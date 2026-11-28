/**
 * What a plugin's `server.mjs` is written against. Type-only: a plugin never imports the host, it receives a
 * `PluginContext` in `setup`. Owned by the SDK (the app imports it from here) and re-exported by `index.ts` as `@comobytes/agent-crew-sdk`.
 */
export type PluginRequest = {
  params: Record<string, string>;
  query: URLSearchParams;
  /** Parsed JSON body; `{}` when the request has none. */
  body: any;
};

/** Returns the JSON answer. Throwing answers with `{ error: message }` (status 400). */
export type PluginHandler = (req: PluginRequest) => unknown | Promise<unknown>;

/** Routes are served under `/api/p/<plugin id>/…`. */
export type PluginRouter = {
  get(pattern: string, handler: PluginHandler): PluginRouter;
  post(pattern: string, handler: PluginHandler): PluginRouter;
  put(pattern: string, handler: PluginHandler): PluginRouter;
  delete(pattern: string, handler: PluginHandler): PluginRouter;
};

export type PluginValue = string | number | boolean;

/** How a plugin can sign in. `mcp`: an MCP server · `key`: a key the user pastes once · `cli`: a command-line tool already signed in on this machine. */
export type PluginAuthKind = 'mcp' | 'key' | 'cli';

/** One entry of `auth` in `plugin.json`. The first entry is the default. */
export type PluginAuthMethod = {
  kind: PluginAuthKind;
  label?: string;
  docsUrl?: string;
  /** cli: the program, how to install it, how to sign in, and a command line (starting with `bin`) that exits 0 when signed in. */
  bin?: string;
  install?: string;
  login?: string;
  check?: string;
  /** key (and mcp that needs a key): the `secret` setting that holds the key. */
  setting?: string;
  /** key: the scopes the key needs, named when it is rejected. */
  scopes?: string[];
  /** key: where the user gets one (a URL or a short hint). */
  where?: string;
  /** mcp: the server's name in Claude's MCP list, or its URL. */
  server?: string;
  /** mcp: what to do when it needs signing in again (default: `claude` then `/mcp`). */
  signIn?: string;
};

/** ok: works · warn: needs the user to do something · error: tried and failed · off: not set up. */
export type PluginAuthState = 'ok' | 'warn' | 'error' | 'off';

/** Why a method is not ok: the web UI picks the copy and the fix actions from it. */
export type PluginAuthReason = 'ok' | 'not-installed' | 'not-signed-in' | 'not-set' | 'rejected' | 'needs-signin' | 'not-configured' | 'error';

/** What `checkAuth` answers. `reason` defaults from `state` (ok → ok, off → not-set, otherwise error). */
export type PluginAuthResult = { state: PluginAuthState; title: string; detail?: string; host?: string; reason?: PluginAuthReason };

export type PluginSettings = {
  /** Saved values on top of the manifest defaults. Secret fields are included here, never in the browser. */
  get(): Record<string, PluginValue | undefined>;
};

export type PluginLogger = { info(...a: unknown[]): void; warn(...a: unknown[]): void; error(...a: unknown[]): void };

export type PluginContext = {
  id: string;
  router: PluginRouter;
  settings: PluginSettings;
  /** Pushes `{ topic, data }` to the plugin's own tab in every open window (`ctx.on(topic, cb)` there). */
  emit(topic: string, data?: unknown): void;
  log: PluginLogger;
  runs: PluginRuns;
  /** How the user chose to sign in. Read it when you call the service, not once: the user can switch it at any time. */
  auth: { method(): PluginAuthKind | undefined; config(): PluginAuthMethod | undefined };
  agentTools: { add(...tools: PluginAgentTool[]): void };
};

/** One argument of an agent tool. Kept to plain JSON on purpose: a plugin never needs the host's validation library. */
export type PluginToolInput = { type: 'string' | 'number' | 'boolean'; description?: string; optional?: boolean; enum?: string[] };

/** A function agents can call. Exposed as `<plugin id>_<name>`; the user chooses which agents may use it (Toolkit → Plugins). */
export type PluginAgentTool = {
  /** lowercase letters, digits and `_` */
  name: string;
  /** What the agent reads to decide when to call it: say what it does and when to use it. */
  description: string;
  input?: Record<string, PluginToolInput>;
  /** The text the agent reads back. Throwing reports the error to the agent. */
  handler: (args: Record<string, unknown>) => string | Promise<string>;
};

/** A run, as much as a plugin may see of it. */
export type PluginRunSummary = {
  id: string;
  title: string;
  problem: string;
  status: string;
  workflowId: string;
  repoPath: string;
  costUsd: number;
  branch?: string;
  prUrl?: string;
  links: { label: string; url?: string; plugin?: string }[];
};

export type PluginRunStatusEvent = { run: PluginRunSummary; from?: string; to: string };

export type PluginStartRunInput = {
  problem: string;
  repoPath: string;
  title?: string;
  /** default: the first workflow */
  workflowId?: string;
  isolate?: boolean;
  links?: { label: string; url?: string }[];
};

export type PluginRuns = {
  list(): PluginRunSummary[];
  get(id: string): PluginRunSummary | undefined;
  start(input: PluginStartRunInput): PluginRunSummary;
  /** Called whenever a run's status changes (started, awaiting approval, done, failed…). Returns the unsubscribe function. */
  onStatus(listener: (event: PluginRunStatusEvent) => void | Promise<void>): () => void;
};

export type PluginTeardown = () => void | Promise<void>;

/** One choice of a `multiselect` setting. `value` is what gets saved, so it must not contain a comma or whitespace. */
export type PluginSettingOption = { value: string; label?: string };
/** `truncated`: more choices exist than are listed. The user can still type one. */
export type PluginSettingOptions = { options: PluginSettingOption[]; truncated?: boolean };

export type PluginDefinition = {
  /** Runs when the plugin is enabled (and on every server start while it stays enabled). May return a teardown. */
  setup(ctx: PluginContext): void | PluginTeardown | Promise<void | PluginTeardown>;
  /** Runs when the plugin is disabled or the server stops, if `setup` did not return one. */
  teardown?: PluginTeardown;
  /** Called with the settings about to be saved (defaults included). Throw to refuse them: the message is shown to the user and nothing is stored. */
  /** Optional: test one declared auth method for real (e.g. call the API with the key). Without it the host checks the CLI, the key and the MCP server itself. */
  checkAuth?(method: PluginAuthMethod): PluginAuthResult | Promise<PluginAuthResult>;
  validateSettings?(values: Record<string, PluginValue | undefined>): void | Promise<void>;
  /**
   * Optional: the choices of the `multiselect` setting `key`, looked up with the saved settings and sign-in. The host asks
   * while the plugin runs and filters the list as the user types. Throw to say why it cannot load; typing still works.
   */
  settingOptions?(key: string): PluginSettingOptions | Promise<PluginSettingOptions>;
};
