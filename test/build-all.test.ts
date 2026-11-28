import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildAllPlugins } from '../src/build.js';

test('builds every plugin folder into <out>/<id> and skips folders without a manifest', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-all-'));
  const src = path.join(root, 'plugins');
  fs.mkdirSync(path.join(src, 'demo', 'src'), { recursive: true });
  fs.mkdirSync(path.join(src, 'not-a-plugin'));
  fs.writeFileSync(path.join(src, 'demo', 'plugin.json'), JSON.stringify({ id: 'demo', server: 'server.mjs' }));
  fs.writeFileSync(path.join(src, 'demo', 'src', 'server.ts'), 'export default { setup() {} };');
  await buildAllPlugins(src, path.join(root, 'out'));
  assert.deepEqual(fs.readdirSync(path.join(root, 'out')), ['demo']);
  fs.rmSync(root, { recursive: true });
});

test('a missing source folder builds nothing', async () => {
  await assert.doesNotReject(buildAllPlugins('/does/not/exist', '/does/not/matter'));
});
