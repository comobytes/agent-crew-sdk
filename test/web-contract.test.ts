import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NewTaskDraft, StartTaskOptions, WebPluginContext } from '../src/web.js';

// Compile-time checks (`npm run typecheck`) that the task methods are optional and the options work as documented.
const olderHost: WebPluginContext = { id: 'x', api: async () => undefined as never, on: () => () => {} };

test('a context without the task methods is still valid, so plugins must check for them', async () => {
  assert.equal(olderHost.startTask, undefined);
  assert.equal(await olderHost.listWorkflows?.(), undefined);
});

test('one task object serves newTask and startTask, in both modes', async () => {
  const task: NewTaskDraft = { title: 't', problem: 'everything the agent needs', link: { label: 'PROJ-1' } };
  const started: StartTaskOptions[] = [];
  const host: WebPluginContext = { ...olderHost, newTask: () => {}, startTask: async (_task, options) => { started.push(options); } };
  host.newTask?.(task);
  await host.startTask?.(task, { mode: 'interactive' });
  await host.startTask?.(task, { mode: 'interactive', skill: 'triage', repos: [{ path: '/a', primary: true }, { path: '/b', base: 'develop' }] });
  await host.startTask?.(task, { mode: 'workflow', workflowId: 'feature', repos: [{ path: '/a' }], isolate: false });
  assert.deepEqual(started.map((o) => o.mode), ['interactive', 'interactive', 'workflow']);
});

// Never called: each line must be a type error.
export const refused = (host: Required<WebPluginContext>) => {
  // @ts-expect-error a workflow defines its own steps
  void host.startTask({}, { mode: 'workflow', workflowId: 'f', repos: [], skill: 's' });
  // @ts-expect-error an interactive session has no workflow
  void host.startTask({}, { mode: 'interactive', workflowId: 'f' });
  // @ts-expect-error a workflow needs repositories
  void host.startTask({}, { mode: 'workflow', workflowId: 'f' });
  // @ts-expect-error the mode is never implied
  void host.startTask({}, { skill: 's' });
};
