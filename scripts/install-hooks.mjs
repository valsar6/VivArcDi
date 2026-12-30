import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.CI) {
  process.exit(0);
}

const found = spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' });
if (found.status !== 0) {
  process.exit(0);
}

const hooks = join(found.stdout.trim(), 'hooks');
const source = fileURLToPath(new URL('./git-hooks/', import.meta.url));
mkdirSync(hooks, { recursive: true });
for (const name of readdirSync(source)) {
  const target = join(hooks, name);
  copyFileSync(join(source, name), target);
  chmodSync(target, 0o755);
}
