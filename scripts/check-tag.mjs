// Fails a release whose tag does not match the version in package.json, so a tag never publishes another version.
import fs from 'node:fs';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const tag = process.argv[2];
if (tag !== `v${version}`) {
  console.error(`Tag "${tag}" does not match package.json version ${version} (expected v${version})`);
  process.exit(1);
}
