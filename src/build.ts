/**
 * Builds plugins: `src/server.ts` → the manifest's `server` bundle (Node), `src/web.tsx` → its `web` bundle (browser, host
 * libraries not included). Used by the `agent-crew-plugin build` command (see cli.ts).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, context, type BuildOptions, type Plugin } from 'esbuild';
import { rewriteSharedImports } from './shared-imports.js';
import { SHARED_MODULES } from './shared-modules.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** `.ts` when run from the sources, `.js` once compiled. */
const ext = path.extname(fileURLToPath(import.meta.url));
/** The SDK's import names → its sources. `@agent-crew/plugin-sdk` is the old name, kept so existing plugins still build. */
const alias = Object.fromEntries(['@comobytes/agent-crew-sdk', '@agent-crew/plugin-sdk'].flatMap((name) => [
  [`${name}/web`, path.join(here, `web${ext}`)],
  [`${name}/manifest`, path.join(here, `manifest${ext}`)],
  [name, path.join(here, `index${ext}`)],
]));

const entryOf = (dir: string, names: string[]) => names.map((n) => path.join(dir, 'src', n)).find((f) => fs.existsSync(f));

/** The web bundle is built in memory so the shared-library imports can be rewritten before it is written. */
const writeWebBundle = (file: string): Plugin => ({
  name: 'agent-crew-web-bundle',
  setup(b) {
    b.onEnd((result) => {
      const out = result.outputFiles?.[0];
      if (result.errors.length || !out) return;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, rewriteSharedImports(out.text));
      console.log(`built ${path.relative(process.cwd(), file)}`);
    });
  },
});

export type BuildPluginOptions = { out?: string; watch?: boolean };

/** Builds one plugin folder; resolves when done (with `watch`: after the first build, then keeps rebuilding). */
export async function buildPlugin(folder: string, { out, watch = false }: BuildPluginOptions = {}): Promise<void> {
  const dir = path.resolve(folder);
  const dest = path.resolve(out ?? dir);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'plugin.json'), 'utf8')) as { server?: string; web?: string };
  const jobs: BuildOptions[] = [];

  if (manifest.server) {
    const entry = entryOf(dir, ['server.ts', 'server.mts']);
    if (!entry) throw new Error(`${folder}: src/server.ts not found`);
    jobs.push({
      entryPoints: [entry], outfile: path.join(dest, manifest.server), bundle: true, platform: 'node', format: 'esm', target: 'node20', alias,
      // Bundled CommonJS dependencies still call require().
      banner: { js: "import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);" },
      logLevel: 'info',
    });
  }
  if (manifest.web) {
    const entry = entryOf(dir, ['web.tsx', 'web.ts', 'web.jsx']);
    if (!entry) throw new Error(`${folder}: src/web.tsx not found`);
    const file = path.join(dest, manifest.web);
    jobs.push({
      entryPoints: [entry], write: false, bundle: true, platform: 'browser', format: 'esm', target: 'es2022', jsx: 'automatic', alias,
      external: [...SHARED_MODULES], legalComments: 'none', logLevel: 'info', outfile: file, plugins: [writeWebBundle(file)],
    });
  }
  if (dest !== dir) {
    fs.mkdirSync(dest, { recursive: true });
    fs.copyFileSync(path.join(dir, 'plugin.json'), path.join(dest, 'plugin.json'));
  }

  if (!watch) {
    await Promise.all(jobs.map((j) => build(j)));
    return;
  }
  const contexts = await Promise.all(jobs.map((j) => context(j)));
  await Promise.all(contexts.map((c) => c.watch()));
  console.log(`watching ${folder} … (Ctrl+C to stop)`);
}

/** Every plugin folder directly under `src` → `<out>/<id>`. A missing `src` builds nothing. */
export async function buildAllPlugins(src: string, out: string): Promise<void> {
  if (!fs.existsSync(src)) return;
  const folders = fs.readdirSync(src, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(src, e.name, 'plugin.json')));
  for (const f of folders) await buildPlugin(path.join(src, f.name), { out: path.join(out, f.name) });
}
