import fs from 'node:fs';
import path from 'node:path';

/** What a new plugin installs to get the SDK: compatible releases of the version that created it. */
export const SDK_SPEC = `^${(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version}`;

const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const titleOf = (id: string) => id.split(/[-_]/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/** The files of a new plugin. Nothing in them points at this machine, so the folder works wherever it is cloned. */
export function toScaffoldFiles(id: string): Record<string, string> {
  if (!ID.test(id)) throw new Error('Plugin id: lowercase letters, digits, - or _ (max 40), starting with a letter or digit');
  const name = titleOf(id);
  return {
    'plugin.json': `${JSON.stringify({
      id, name, version: '0.1.0', description: `${name} plugin`, server: 'server.mjs', web: 'web.js', tab: { title: name, icon: 'tool' },
      settings: [
        { key: 'greeting', label: 'Greeting', type: 'string', default: 'Hello', description: 'Example setting: the host renders this form and stores the value.' },
        { key: 'apiKey', label: 'API key', type: 'secret', description: 'Example secret: it reaches server.mjs, never the browser.' },
      ],
      // How the plugin signs in, preferred first. The Integrations page shows the active one under the plugin's name and lets the user pick.
      // Other kinds: { kind: 'cli', bin, install, login, check } · { kind: 'mcp', server, signIn? }. Delete this if the plugin needs no sign-in.
      auth: [{ kind: 'key', setting: 'apiKey', where: 'https://example.com/settings/tokens' }],
    }, null, 2)}\n`,
    'src/server.ts': `import { definePlugin } from '@comobytes/agent-crew-sdk';

export default definePlugin({
  setup(ctx) {
    // ctx.auth.method() is how the user chose to sign in ('key' here); read it when you call the service, the user can switch at any time.
    // GET /api/p/${id}/hello
    ctx.router.get('/hello', () => ({ message: \`\${ctx.settings.get().greeting ?? 'Hello'} from ${id}\` }));

    // Tell the tab when a run changes status (ctx.on('run', …) in src/web.tsx).
    ctx.runs.onStatus((e) => ctx.emit('run', { title: e.run.title, to: e.run.status }));

    // Optional: a function agents can call. Allow agents to use it in Settings → Plugins.
    ctx.agentTools.add({
      name: 'hello',
      description: 'Says hello. Replace this with something useful and describe when an agent should use it.',
      input: { who: { type: 'string', description: 'Who to greet' } },
      handler: (args) => \`Hello, \${String(args.who)}!\`,
    });
  },
});
`,
    'src/web.tsx': `import { useEffect, useState } from 'react';
import { Card, Typography } from 'antd';
import { defineWebPlugin, type WebPluginContext } from '@comobytes/agent-crew-sdk/web';

const Tab = ({ ctx }: { ctx: WebPluginContext }) => {
  const [message, setMessage] = useState('Loading…');
  const [lastRun, setLastRun] = useState('');

  useEffect(() => {
    ctx.api<{ message: string }>('/hello').then((r) => setMessage(r.message)).catch((e: Error) => setMessage(e.message));
    return ctx.on('run', (d) => setLastRun(\`\${(d as { title: string }).title} → \${(d as { to: string }).to}\`));
  }, [ctx]);

  return (
    <Card
      size="small"
      title="${name}"
    >
      <Typography.Paragraph>{message}</Typography.Paragraph>
      {lastRun && <Typography.Text type="secondary">Last run update: {lastRun}</Typography.Text>}
    </Card>
  );
};

export default defineWebPlugin({ Tab });
`,
    'package.json': `${JSON.stringify({
      name: `agent-crew-plugin-${id}`, private: true, type: 'module',
      scripts: { build: 'agent-crew-plugin build .', watch: 'agent-crew-plugin build . --watch', typecheck: 'tsc' },
      devDependencies: {
        '@comobytes/agent-crew-sdk': SDK_SPEC,
        // Types for editors. The app provides react, antd and styled-components when the plugin runs.
        '@types/node': '^26.0.0', '@types/react': '^19.0.0', antd: '^6.0.0', react: '^19.0.0', typescript: '^7.0.0',
      },
    }, null, 2)}\n`,
    'tsconfig.json': `${JSON.stringify({
      compilerOptions: {
        target: 'ES2022', lib: ['ES2023', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, skipLibCheck: true, noEmit: true,
        types: ['node'],
      },
      include: ['src'],
    }, null, 2)}\n`,
    '.gitignore': 'server.mjs\nweb.js\nnode_modules\n',
  };
}

/** Writes a new plugin project into `<parent>/<id>`. Refuses to touch an existing folder. */
export function scaffoldPlugin(id: string, parent: string): string {
  const files = toScaffoldFiles(id);
  const dir = path.resolve(parent, id);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
