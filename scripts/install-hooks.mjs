import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync } from 'node:fs';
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
const target = join(hooks, 'pre-push');
mkdirSync(hooks, { recursive: true });
copyFileSync(fileURLToPath(new URL('./git-hooks/pre-push', import.meta.url)), target);
chmodSync(target, 0o755);
