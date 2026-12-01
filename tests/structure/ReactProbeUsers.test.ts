import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MODULES = join(ROOT, 'src', 'modules');

function typescriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return typescriptFiles(path);
    }
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

const folderOf = (file: string): string => relative(MODULES, file).split(sep)[0] ?? '';

const foldersMatching = (needle: string): Set<string> =>
  new Set(
    typescriptFiles(MODULES)
      .filter((file) => readFileSync(file, 'utf8').includes(needle))
      .map(folderOf),
  );

test('every module that builds ReactInternals registers the React probe', () => {
  const builders = foldersMatching('new ReactInternals(');
  const registers = foldersMatching('registerReactProbe(');
  const missing = [...builders].filter((folder) => !registers.has(folder));
  assert.deepEqual(missing, []);
  assert.ok(builders.size > 0);
});
