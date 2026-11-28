import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scaffoldPlugin, toScaffoldFiles } from '../src/scaffold.js';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the scaffold names the plugin and holds nothing specific to this machine', () => {
  const files = toScaffoldFiles('my-tool');
  const manifest = JSON.parse(files['plugin.json']);
  assert.deepEqual([manifest.id, manifest.name, manifest.tab.title], ['my-tool', 'My Tool', 'My Tool']);
  assert.equal(JSON.parse(files['package.json']).devDependencies['@comobytes/agent-crew-sdk'], `^${version}`);
  assert.equal(JSON.parse(files['tsconfig.json']).compilerOptions.paths, undefined);
  assert.ok(!Object.values(files).join('').includes(os.homedir()));
  assert.match(files['src/server.ts'], /\/api\/p\/my-tool\/hello/);
});

test('bad ids are refused', () => {
  for (const bad of ['', 'Has Space', '../x', 'UPPER', '-lead']) assert.throws(() => toScaffoldFiles(bad), /Plugin id/, bad);
});

test('it writes the project and never overwrites an existing folder', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-scaffold-'));
  const dir = scaffoldPlugin('demo', parent);
  assert.ok(fs.existsSync(path.join(dir, 'src', 'web.tsx')));
  assert.ok(fs.existsSync(path.join(dir, 'plugin.json')));
  assert.throws(() => scaffoldPlugin('demo', parent), /already exists/);
});
