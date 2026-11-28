import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PluginSkillRun, WebPluginContext } from '../src/web.js';

// Compile-time checks (`npm run typecheck`) that the skill methods are optional and usable as documented.
const olderHost: WebPluginContext = { id: 'x', api: async () => undefined as never, on: () => () => {} };

test('a context without the skill methods is still valid, so plugins must check for them', async () => {
  assert.equal(olderHost.runSkill, undefined);
  assert.equal(await olderHost.runsFor?.('PROJ-1'), undefined);
});

test('a host with the skill methods', async () => {
  const run: PluginSkillRun = { state: 'done', skill: 'triage', startedAt: 1, report: 'ok' };
  const host: WebPluginContext = { ...olderHost, runSkill: async () => {}, runsFor: async () => [run] };
  await host.runSkill?.('triage', 'PROJ-1', { repoPath: '/r', link: { label: 'PROJ-1' } });
  assert.deepEqual(await host.runsFor?.('PROJ-1'), [run]);
});
