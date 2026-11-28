# Agent Crew plugins

A plugin adds a **backend** (routes, settings, live messages, agent tools, run hooks) and/or a **tab** and a **New Task section** to Agent Crew. Plugins are TypeScript, built to plain ESM, and run with your permissions: plugins you add start **disabled** (turn them on in Settings → Plugins). `examples/hello` is a small complete example.

```
<plugins folder>/<id>/            ~/.agent-crew/plugins, or AGENT_CREW_PLUGINS (in the app: its user-data folder)
├── plugin.json                   manifest
├── server.mjs                    built from src/server.ts (optional; .mjs so Node always reads it as ESM)
└── web.js                        built from src/web.tsx (optional; needed for a tab or a New Task section)
```

This is the SDK, `@comobytes/agent-crew-sdk`: types and helpers (`/web` for the browser part, `/manifest` for `plugin.json` types and validation) and the `agent-crew-plugin` command that creates and builds plugins. Install it from npm.

## Quick start

```bash
npx --yes --package=@comobytes/agent-crew-sdk agent-crew-plugin new my-tool   # scaffolds ~/.agent-crew/plugins/my-tool (--dir to put it elsewhere)
cd ~/.agent-crew/plugins/my-tool
npm install
npm run watch                                 # or `npm run build` for a single build
```

Start Agent Crew with `AGENT_CREW_PLUGIN_DEV=1` so a rebuild reloads the plugin (and the open tab), then Settings → Plugins → turn it on. Without it, press **Reload** on the plugin's card after each build.

## Installing from Git

Settings → Plugins → **Install from Git** clones a repository (`git@host:org/repo`, `https://…`, or a local path) into the plugins folder with your own git, so SSH keys work. The repo root must hold `plugin.json` and the **built** `server.mjs` / `web.js` (commit the build output). The plugin starts switched off; **Update** pulls the installed branch or tag and restarts it, **Remove** deletes it and its settings.

## plugin.json

```json
{
  "id": "my-tool", "name": "My Tool", "version": "1.0.0", "description": "…",
  "server": "server.mjs", "web": "web.js",
  "tab": { "title": "My Tool", "icon": "tool" },
  "color": "#6c8cff", "readOnly": true, "setup": "Uses the foo CLI: brew install foo",
  "settings": [
    { "key": "baseUrl", "label": "Base URL", "type": "string", "default": "https://example.com" },
    { "key": "apiKey", "label": "API key", "type": "secret" }
  ]
}
```

- `id` must equal the folder name. Setting types: `string`, `secret`, `boolean`, `number`. The host renders the form and stores the values; **secrets reach `server.mjs` only**, the browser just learns whether they are set.
- `"multiselect": true` on a `string` setting makes it a searchable list the user picks several values from. Return the choices from `settingOptions(key)` in `definePlugin`: `{ options: [{ value, label? }], truncated? }`. The value stays comma-separated text, and the user can also type one that is not listed, so values must not contain commas or whitespace. The list is asked for while the plugin runs, uses the saved settings and sign-in, and is filtered in the browser as the user types. Hosts that do not know the flag show a text box.
- `auth` (optional) declares how the plugin signs in; see [Authentication](#authentication).
- Tab icons: `api bug cloud code message robot smile tool` (default: an app grid). `tab` needs `web`.

## Authentication

Authentication is part of the manifest, not of your code. List the ways the plugin can sign in, **preferred first** (the first entry is the default). The Integrations page shows the active method under the plugin's name with a live status, offers **test**, and lets the user switch method; nothing there is specific to your plugin.

```json
"auth": [
  { "kind": "cli", "bin": "gh", "check": "gh auth status", "install": "brew install gh", "login": "gh auth login" },
  { "kind": "key", "setting": "token", "scopes": ["repo"], "where": "https://github.com/settings/tokens" },
  { "kind": "mcp", "server": "github", "signIn": "`claude` then `/mcp`" }
]
```

| kind | what it means | stored by Agent Crew | fields |
| --- | --- | --- | --- |
| `cli` | a command-line tool already signed in on this machine | nothing | `bin`, `check` (a command line starting with `bin` that exits 0 when signed in), `install`, `login` |
| `key` | a key the user pastes once | yes, on this machine; never sent to the browser | `setting` (a `secret` setting), `scopes`, `where` |
| `mcp` | an MCP server, either one signed in through Claude Code (`/mcp`) or a remote one the plugin talks to | nothing, or the key it needs (`setting`) | `server` (its name in Claude's MCP list, or its URL), `signIn` |

Every entry also takes `label` and `docsUrl`. Each kind may appear once. The `secret` setting named by `key` or `mcp` is edited in the auth row, not in the settings form.

- **Which one is active:** `ctx.auth.method()` (`'cli' | 'key' | 'mcp'`) and `ctx.auth.config()` (the declared entry). Call them when you need them: the user can switch at any time.
- **Testing:** without any code the host tests the CLI (runs `check`), the key (is it set) and the MCP server (is it connected in Claude's list). To test for real (call the API, name the missing scope) export `checkAuth(method)` from `definePlugin` and return `{ state: 'ok' | 'warn' | 'error' | 'off', title, detail?, host?, reason? }`. `reason` (`not-set`, `rejected`, `needs-signin`, …) picks the fix actions the user sees.
- **Switching:** the new method must test ok before it becomes active, so a failed switch leaves the plugin on the previous one. A plugin without `auth` keeps working and shows "auth · not declared".

## Server: `src/server.ts`

```ts
import { definePlugin } from '@comobytes/agent-crew-sdk';

export default definePlugin({
  setup(ctx) {
    ctx.router.get('/issues', async () => fetchIssues(ctx.settings.get().apiKey));  // GET /api/p/<id>/issues
    ctx.emit('changed', { n: 1 });                                                  // → ctx.on('changed', …) in the tab

    // React to runs: called when a run's status changes (running, awaiting_approval, done, failed…).
    ctx.runs.onStatus((e) => { if (e.to === 'done') notify(e.run.title, e.run.prUrl); });
    const run = ctx.runs.start({ problem: '…', repoPath: '/path/to/repo' });          // start a run yourself

    // Functions agents can call (exposed as `<id>_lookup`). Nobody may use them until you allow agents in Settings → Plugins.
    ctx.agentTools.add({
      name: 'lookup',
      description: 'Looks up a ticket. Use it when the task names a ticket key.',   // what the agent reads: say when to use it
      input: { key: { type: 'string', description: 'e.g. PROJ-123' } },
      handler: async (args) => lookup(String(args.key)),
    });

    return () => { /* teardown: runs when disabled, reloaded or on shutdown */ };
  },

  // Optional: refuse settings before they are saved (the message is shown to the user, nothing is stored).
  async validateSettings(values) { if (!(await tokenWorks(values.apiKey))) throw new Error('The token was rejected'); },
});
```

`ctx` has `id`, `auth`, `router` (`get/post/put/delete`; a thrown error answers `{ error }`), `settings.get()`, `emit`, `log`, `runs` and `agentTools`. A plugin that throws in `setup` is shown as failed in Settings; it never stops the server. Agent tools reach agents run by workflows, chats and the conductor (not terminal sessions, which run the real Claude Code CLI).

## Web: `src/web.tsx`

```tsx
import { defineWebPlugin, type NewTaskProps, type WebPluginContext } from '@comobytes/agent-crew-sdk/web';

const Tab = ({ ctx }: { ctx: WebPluginContext }) => { /* ctx.api('/issues'), ctx.on('changed', cb) */ };

// Optional: a section in the New Task dialog. `onPick` fills the form and the run keeps the link in its header.
const NewTask = ({ ctx, open, linked, onPick, onClear }: NewTaskProps) => {
  /* onPick({ title, problem, link: { label: 'PROJ-1', url } }) */
};

export default defineWebPlugin({ Tab, NewTask });   // either or both
```

### Starting tasks

A task is the same object for every plugin: `{ title?, problem, link? }`. Put everything the agent needs into `problem` (a ticket's description and comments, a pull request, a stack trace); the app does not shorten or interpret it.

```tsx
const task = { title: 'PROJ-1: Login fails', problem: ticketAsMarkdown, link: { label: 'PROJ-1', url } };

ctx.newTask?.(task);                                                                // the user reviews it first
await ctx.startTask?.(task, { mode: 'interactive', skill: 'triage-investigation' }); // one agent, starts now, no repository
await ctx.startTask?.(task, { mode: 'workflow', workflowId, repos: [{ path: '/code/api', primary: true }, { path: '/code/web', base: 'develop' }] });
```

| option | `interactive` | `workflow` |
| --- | --- | --- |
| `skill` | optional | not accepted: the workflow defines its steps |
| `workflowId` | not accepted | required, from `ctx.listWorkflows()` |
| `repos` | optional; without it the session starts in an empty folder | at least one |
| `isolate` | only with `repos`; default `true` | default `true` |

- **Repositories:** paths are absolute. Agents start in the `primary` one (the first marked, else the first) and may work in the others. Repeated paths count once. When isolated, each gets a worktree on the same branch name, so each needs git and at least one commit. `base` is only accepted when isolated.
- **Limits:** `problem` can be up to 24,000 characters. A longer one is refused, never cut.
- **No result comes back.** The app opens the run and the user carries on there.
- **Starts without a review.** Call it only from something the user clicked. `problem` often holds text other people wrote: the app labels it as reference material, which does not guarantee an agent ignores instructions in it. A worktree is not a sandbox.
- **Skills** are loaded the way Claude Code loads them in that folder. The app does not check that the skill exists. A project skill needs its repository (committed, when isolated).
- **Plugin agent tools** do not reach interactive sessions that run in the terminal, so do not rely on them for what the agent needs to start.
- Both methods are absent on older versions of Agent Crew: check before calling them.

`react`, `react-dom`, `antd` and `styled-components` are the app's own copies (the build leaves them out). Anything else, including icons, is bundled into `web.js`. A crash in a plugin's UI is contained to that plugin.

## Build

`agent-crew-plugin build <folder> [--watch] [--out <dir>]` bundles `src/server.ts` and `src/web.tsx` to the paths in `plugin.json`. `agent-crew-plugin build --all <folder of plugins> --out <dir>` builds every plugin in a folder into `<dir>/<id>`. The SDK's own imports are bundled from the copy that runs the build. The old import name `@agent-crew/plugin-sdk` still builds.

## Working on the SDK

```bash
npm install            # also builds dist/
npm run typecheck
npm test
npm run test:package   # installs the packed SDK in an empty folder and builds a new plugin there
```

Agent Crew itself depends on this package: the plugin types, manifest validation and shared-library list here are the contract it runs. A change to them reaches the app when it updates the version it installs.

## Releasing

Pushing a tag `v<version>` runs `.github/workflows/release.yml`, which checks the package and publishes it to npm through trusted publishing (no stored token). From an up-to-date `main`:

```bash
npm version patch          # or minor / major: updates package.json, commits and tags
git push --follow-tags
```

Before 1.0, **any release, patches included, may break plugins**: pin an exact version if that matters. `0.1.3` removed `ctx.runSkill`, `ctx.runsFor` and `PluginSkillRun` (added in `0.1.2`) in favour of `ctx.startTask`, which returns no result. From 1.0, removing or changing part of the contract (including a major upgrade of a shared library) is a major release.

Publishing relies on a trusted publisher in the package's settings on npmjs.com: GitHub Actions, organization `comobytes`, repository `agent-crew-sdk`, workflow `release.yml`, with the `npm publish` action allowed. A new trusted publisher expires unless it publishes successfully within 2 days.

## License

[Apache-2.0](LICENSE)
