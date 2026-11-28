/** `@comobytes/agent-crew-sdk/web`: what a plugin's `web.js` is written against. */
import type { ComponentType } from 'react';

export type WebPluginContext = {
  id: string;
  /** Calls the plugin's own server routes: `ctx.api('/greeting')` → `GET /api/p/<id>/greeting`. Throws the server's error message. */
  api<T = unknown>(path: string, body?: unknown, method?: 'POST' | 'PUT' | 'DELETE'): Promise<T>;
  /** Listens to what the server part sends with `ctx.emit(topic, data)`. Returns the unsubscribe function. */
  on(topic: string, listener: (data: unknown) => void): () => void;
  /** Opens the New Task dialog with this plugin as the source and the draft filled in (e.g. a "Start task" button on a ticket). Absent on older hosts. */
  newTask?(draft: NewTaskDraft): void;
  /**
   * Starts a chat session that runs a skill, right away. The skill must be in the repository's `.claude/skills`
   * (committed, when the run is isolated). Resolves once the session has started, not when the skill finishes:
   * follow it with `runsFor`. Rejects with the app's message if it cannot start. Absent on older hosts.
   */
  runSkill?(skill: string, arg: string, options: RunSkillOptions): Promise<void>;
  /** This plugin's skill runs whose link has this label (e.g. an issue key), newest first. Absent on older hosts. */
  runsFor?(label: string): Promise<PluginSkillRun[]>;
};

export type RunSkillOptions = {
  /** Absolute path of the repository to run in. The plugin chooses it. */
  repoPath: string;
  /** What the run is about. It is shown on the run, and `runsFor` finds the run by its label. */
  link: { label: string; url?: string };
  /** Work in a new git worktree (default). `false` runs in `repoPath` itself, so the skill can change your checkout. */
  isolate?: boolean;
};

export type PluginSkillRun = {
  /** `done`: the agent finished its turn. The session may still be open for a reply. */
  state: 'running' | 'done' | 'failed';
  skill: string;
  /** Milliseconds since the epoch. */
  startedAt: number;
  /** One line: the start of the agent's answer, or why it failed. */
  summary?: string;
  /** The agent's last answer, once it is done. */
  report?: string;
  /** Estimated cost, formatted (e.g. `$0.042`). */
  cost?: string;
  /** Opens the run in Agent Crew. */
  url?: string;
};

/** What a plugin hands to the New Task dialog: text for the form, and where it came from (shown on the run). */
export type NewTaskDraft = { title?: string; problem?: string; link?: { label: string; url?: string } };

export type NewTaskProps = {
  ctx: WebPluginContext;
  /** The dialog is open: (re)load what you offer now. */
  open: boolean;
  /** The `link.label` this plugin already filled in, or null. Show it with a way to undo (`onClear`). */
  linked: string | null;
  onPick(draft: NewTaskDraft): void;
  onClear(): void;
};

export type WebPluginDefinition = {
  /** Rendered in the plugin's tab (the manifest's `tab`). React, Ant Design and styled-components are the host's own. */
  Tab?: ComponentType<{ ctx: WebPluginContext }>;
  /** A section at the top of the New Task dialog, to start a task from something the plugin knows (a ticket, a message…). */
  NewTask?: ComponentType<NewTaskProps>;
};

/** The default export of a plugin's web entry. Identity at runtime: it only gives you types. */
export const defineWebPlugin = (definition: WebPluginDefinition): WebPluginDefinition => definition;
