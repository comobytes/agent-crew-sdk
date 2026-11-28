import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildPlugin } from '../src/build.js';

const SERVER = `import { definePlugin } from '@comobytes/agent-crew-sdk';
export default definePlugin({ setup(ctx) { ctx.router.get('/x', () => ({ ok: true })); } });`;
const WEB = `import { Button } from 'antd';
import { defineWebPlugin } from '@comobytes/agent-crew-sdk/web';
export default defineWebPlugin({ Tab: () => <Button>hi</Button> });`;

const makePlugin = (manifest: object, files: Record<string, string>) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-build-'));
  fs.writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(manifest));
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  return dir;
};

test('builds the server and web bundles next to plugin.json, routing host libraries to the page registry', async () => {
  const dir = makePlugin({ id: 'demo', server: 'server.mjs', web: 'web.js' }, { 'src/server.ts': SERVER, 'src/web.tsx': WEB });
  await buildPlugin(dir);
  const server = fs.readFileSync(path.join(dir, 'server.mjs'), 'utf8');
  assert.match(server, /createRequire/);
  assert.match(server, /\/x/);
  const web = fs.readFileSync(path.join(dir, 'web.js'), 'utf8');
  assert.match(web, /__AGENT_CREW__\.shared\["antd"\]/);
  assert.doesNotMatch(web, /from ["']antd["']/);
  fs.rmSync(dir, { recursive: true });
});

test('with --out it writes the bundles and a copy of plugin.json there and leaves the source folder clean', async () => {
  const dir = makePlugin({ id: 'demo', server: 'server.mjs' }, { 'src/server.ts': SERVER });
  const out = path.join(dir, 'dist', 'demo');
  await buildPlugin(dir, { out });
  assert.deepEqual(fs.readdirSync(out).sort(), ['plugin.json', 'server.mjs']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'plugin.json'), 'utf8')).id, 'demo');
  assert.equal(fs.existsSync(path.join(dir, 'server.mjs')), false);
  fs.rmSync(dir, { recursive: true });
});

test('a manifest without server or web builds nothing', async () => {
  const dir = makePlugin({ id: 'empty' }, {});
  await buildPlugin(dir);
  assert.deepEqual(fs.readdirSync(dir), ['plugin.json']);
  fs.rmSync(dir, { recursive: true });
});

test('a declared bundle with no source file is an error naming the missing entry', async () => {
  const noServer = makePlugin({ id: 'a', server: 'server.mjs' }, {});
  await assert.rejects(buildPlugin(noServer), /src\/server\.ts not found/);
  const noWeb = makePlugin({ id: 'b', web: 'web.js' }, {});
  await assert.rejects(buildPlugin(noWeb), /src\/web\.tsx not found/);
  fs.rmSync(noServer, { recursive: true });
  fs.rmSync(noWeb, { recursive: true });
});

test('a folder without plugin.json fails', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-build-'));
  await assert.rejects(buildPlugin(dir), /ENOENT/);
  fs.rmSync(dir, { recursive: true });
});

test('a source with a syntax error rejects the build', async () => {
  const dir = makePlugin({ id: 'bad', server: 'server.mjs' }, { 'src/server.ts': 'export default {{' });
  await assert.rejects(buildPlugin(dir));
  fs.rmSync(dir, { recursive: true });
});
