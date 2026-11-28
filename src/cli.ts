#!/usr/bin/env node
/**
 * agent-crew-plugin new <id> [--dir <parent folder>]
 * agent-crew-plugin build <folder> [--watch] [--out <dir>]
 * agent-crew-plugin build --all <folder of plugins> --out <dir>
 */
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from './args.js';
import { buildAllPlugins, buildPlugin } from './build.js';
import { scaffoldPlugin } from './scaffold.js';

const USAGE = `Usage:
  agent-crew-plugin new <id> [--dir <parent folder>]
  agent-crew-plugin build <folder> [--watch] [--out <dir>]
  agent-crew-plugin build --all <folder of plugins> --out <dir>`;

/** The plugins folder Agent Crew scans, so a new plugin shows up in the app once built. */
const pluginsDir = () => process.env.AGENT_CREW_PLUGINS ?? path.join(os.homedir(), '.agent-crew', 'plugins');

function create(args: string[]) {
  const { positional, flags } = parseArgs(args, ['--dir']);
  const id = positional[0];
  if (!id) throw new Error(USAGE);
  const dir = scaffoldPlugin(id, flags['--dir'] ?? pluginsDir());
  console.log(`Created ${dir}\n\nNext:\n  cd ${dir}\n  npm install\n  npm run watch\nStart Agent Crew with AGENT_CREW_PLUGIN_DEV=1 (rebuilds reload the plugin by themselves), then Settings → Plugins → turn "${id}" on.`);
}

async function build(args: string[]) {
  const { positional, flags } = parseArgs(args, ['--out', '--all']);
  const out = flags['--out'];
  if (flags['--all']) {
    if (!out) throw new Error(USAGE);
    return buildAllPlugins(flags['--all'], out);
  }
  if (!positional[0]) throw new Error(USAGE);
  await buildPlugin(positional[0], { out, watch: args.includes('--watch') });
}

async function main([command, ...args]: string[]) {
  if (command === 'new') return create(args);
  if (command === 'build') return build(args);
  throw new Error(USAGE);
}

main(process.argv.slice(2)).catch((e: Error) => { console.error(e.message); process.exit(1); });
