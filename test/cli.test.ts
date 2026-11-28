import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.ts');
const run = (args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', script, 'new', ...args], { encoding: 'utf8', timeout: 30_000 });

test('creates the plugin under --dir and prints the next steps', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-new-'));
  const r = run(['demo-tool', '--dir', parent]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(parent, 'demo-tool', 'plugin.json')));
  assert.match(r.stdout, /Created .*demo-tool/);
  assert.match(r.stdout, /npm run watch/);
  assert.match(r.stdout, /turn "demo-tool" on/);
  fs.rmSync(parent, { recursive: true });
});

test('without an id it prints usage and exits 1', () => {
  const r = run([]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Usage:\n  agent-crew-plugin new/);
});

test('an invalid id or an existing folder exits 1 with the reason', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-new-'));
  assert.match(run(['Bad Id', '--dir', parent]).stderr, /Plugin id/);
  assert.equal(run(['ok', '--dir', parent]).status, 0);
  const again = run(['ok', '--dir', parent]);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /already exists/);
  fs.rmSync(parent, { recursive: true });
});
