/** `@comobytes/agent-crew-sdk`: what a plugin's `server.mjs` is written against. */
import type { PluginDefinition } from './types.js';

export type * from './types.js';

/** The default export of a plugin's server entry. Identity at runtime: it only gives you types. */
export const definePlugin = (definition: PluginDefinition): PluginDefinition => definition;
