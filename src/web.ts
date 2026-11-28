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
   * Starts the task right away (an interactive session or a workflow) and opens it in Agent Crew, where the user carries on.
   * The same object works with `newTask`, which lets the user review it first; here `task.problem` is required.
   * The user does not review the task before an agent reads it, so call this only from something they clicked.
   * Resolves once the run has started. Rejects with the app's message if it cannot start. Absent on older hosts.
   */
  startTask?(task: NewTaskDraft, options: StartTaskOptions): Promise<void>;
  /** The workflows `startTask` accepts. They differ between installations, so do not assume an id exists. Absent on older hosts. */
  listWorkflows?(): Promise<WorkflowSummary[]>;
};

/**
 * A task from a plugin, the same for every source: whatever is specific to it (a ticket, a pull request, a stack
 * trace) goes into `problem`, as text or Markdown, with everything the agent needs to start.
 */
export type NewTaskDraft = {
  /** The name shown in Agent Crew. */
  title?: string;
  problem?: string;
  /** Where the task came from. Shown on the run; `startTask` also tells the agent. */
  link?: { label: string; url?: string };
};

export type RunRepo = {
  /** Absolute path of a local repository. */
  path: string;
  /** Agents start here and may also work in the others. The first one marked wins; without a mark, the first. */
  primary?: boolean;
  /** Branch the worktree starts from (isolated runs only). Default: the one saved in Agent Crew, else the one checked out. */
  base?: string;
};

export type StartTaskOptions =
  /** The user works with one agent, optionally starting with a skill. */
  | {
    mode: 'interactive';
    skill?: string;
    /** Leave out for work that needs no local code: the session starts in an empty folder. */
    repos?: RunRepo[];
    /** Only with `repos`. Default `true`: a new git worktree per repository. `false` works in the checkouts themselves. */
    isolate?: boolean;
    workflowId?: never;
  }
  /** The workflow's steps and agents do the work, with its usual approvals. */
  | {
    mode: 'workflow';
    /** From `listWorkflows()`. */
    workflowId: string;
    /** At least one. */
    repos: RunRepo[];
    isolate?: boolean;
    skill?: never;
  };

export type WorkflowSummary = { id: string; name: string };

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
