import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/args.js';

test('the first argument is the folder when no flag comes before it', () => {
  assert.deepEqual(parseArgs(['examples/plugins/hello'], ['--out']), { positional: ['examples/plugins/hello'], flags: {} });
});

test('flag values are not mistaken for the folder, in any order', () => {
  assert.deepEqual(parseArgs(['--out', 'dist/x', 'my-plugin', '--watch'], ['--out']), { positional: ['my-plugin'], flags: { '--out': 'dist/x' } });
  assert.deepEqual(parseArgs(['my-plugin', '--out', 'dist/x'], ['--out']), { positional: ['my-plugin'], flags: { '--out': 'dist/x' } });
});

test('no arguments', () => {
  assert.deepEqual(parseArgs([], ['--out']), { positional: [], flags: {} });
});
