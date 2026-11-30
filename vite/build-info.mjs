// Which build this is, shown on the main menu so a bug report can say: version from package.json and the commit.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

let commit = '';
try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
catch { /* not a git checkout */ }

export const define = { __BUILD__: JSON.stringify(commit ? `v${version} (${commit})` : `v${version}`) };
