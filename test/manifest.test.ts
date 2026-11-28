import test from 'node:test';
import assert from 'node:assert/strict';
import { fromManifestFileToInternalManifest } from '../src/manifest.js';

const base = { id: 'jira', name: 'Jira', server: 'server.js' };

test('a valid manifest is normalised', () => {
  const m = fromManifestFileToInternalManifest({ ...base, web: 'web.js', tab: { title: 'Issues', icon: 'bug' }, settings: [{ key: 'url', label: 'URL', default: 'x' }] }, 'jira');
  assert.equal(m.version, '0.0.0');
  assert.deepEqual(m.tab, { title: 'Issues', icon: 'bug' });
  assert.deepEqual(m.settings, [{ key: 'url', label: 'URL', type: 'string', default: 'x' }]);
});

test('optional display fields: color, readOnly, setup', () => {
  const m = fromManifestFileToInternalManifest({ ...base, color: '#a1B2c3', readOnly: true, setup: '  brew install x ' }, 'jira');
  assert.equal(m.color, '#a1B2c3');
  assert.equal(m.readOnly, true);
  assert.equal(m.setup, 'brew install x');
  assert.equal(fromManifestFileToInternalManifest({ ...base, color: '#abc' }, 'jira').color, '#abc');
});

test('invalid or absent display fields are dropped, not fatal', () => {
  for (const bad of ['red', '#abcd', '#12345g', 'url(x)', 7]) assert.equal(fromManifestFileToInternalManifest({ ...base, color: bad }, 'jira').color, undefined, String(bad));
  const m = fromManifestFileToInternalManifest({ ...base, readOnly: 'yes' }, 'jira');
  assert.deepEqual([m.color, m.readOnly, m.setup], [undefined, undefined, undefined]);
});

test('the id must match the folder and be a slug', () => {
  assert.throws(() => fromManifestFileToInternalManifest(base, 'other'), /must match the folder/);
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, id: 'Bad Id' }, 'Bad Id'), /"id" must be/);
});

test('bundle paths stay inside the plugin folder', () => {
  for (const bad of ['../x.js', '/etc/x.js', 'a/../../x.js', 'x.txt', 'a\\b.js']) assert.throws(() => fromManifestFileToInternalManifest({ ...base, server: bad }, 'jira'), /relative path/, bad);
  assert.doesNotThrow(() => fromManifestFileToInternalManifest({ ...base, server: 'dist/server.mjs' }, 'jira'));
});

test('a plugin needs a part, and a tab needs a web part', () => {
  assert.throws(() => fromManifestFileToInternalManifest({ id: 'a', name: 'A' }, 'a'), /"server" and\/or "web"/);
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, tab: { title: 'T' } }, 'jira'), /needs a "web" bundle/);
});

test('settings are validated', () => {
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, settings: [{ key: '1x' }] }, 'jira'), /bad setting key/);
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, settings: [{ key: 'a', type: 'date' }] }, 'jira'), /unknown type/);
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, settings: [{ key: 'a' }, { key: 'a' }] }, 'jira'), /unique/);
  assert.throws(() => fromManifestFileToInternalManifest({ ...base, settings: [{ key: 'n', type: 'number', default: 'x' }] }, 'jira'), /not a number/);
});

test('multiselect is kept on a string setting, dropped unless true, and refused on other types', () => {
  const field = (extra: object) => fromManifestFileToInternalManifest({ ...base, settings: [{ key: 'repos', label: 'Repos', ...extra }] }, 'jira').settings[0];
  assert.equal(field({ multiselect: true }).multiselect, true);
  assert.equal('multiselect' in field({ multiselect: 'yes' }), false);
  for (const type of ['secret', 'boolean', 'number']) assert.throws(() => field({ type, multiselect: true }), /only on a string setting/, type);
});
