// Packs the SDK, installs the tarball in an empty folder and creates, type checks and builds a plugin there.
// Catches anything that only works inside this repository.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-sdk-smoke-'));
const run = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

const tarball = path.join(work, run(root, 'npm', 'pack', '--silent', '--pack-destination', work).trim().split('\n').pop());
const host = path.join(work, 'host');
fs.mkdirSync(host);
fs.writeFileSync(path.join(host, 'package.json'), '{ "private": true }');
run(host, 'npm', 'install', '--silent', tarball);
run(host, 'npx', '--no-install', 'agent-crew-plugin', 'new', 'smoke', '--dir', work);

const plugin = path.join(work, 'smoke');
const manifest = path.join(plugin, 'package.json');
const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
pkg.devDependencies['@comobytes/agent-crew-sdk'] = `file:${tarball}`;
fs.writeFileSync(manifest, JSON.stringify(pkg));
run(plugin, 'npm', 'install', '--silent');
run(plugin, 'npm', 'run', '--silent', 'typecheck');
run(plugin, 'npm', 'run', '--silent', 'build');
for (const f of ['server.mjs', 'web.js']) if (!fs.existsSync(path.join(plugin, f))) throw new Error(`${f} was not built`);
fs.rmSync(work, { recursive: true });
console.log('OK: the packed SDK creates, type checks and builds a plugin outside this repository');
