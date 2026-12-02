import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIRECTORY = join(ROOT, 'src', 'modules', 'settingspage');
const BUTTON = join(DIRECTORY, 'SettingsButton.ts');

const typescriptFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return typescriptFiles(path);
    }
    return entry.name.endsWith('.ts') ? [path] : [];
  });

test('reads the waves service without importing its module', () => {
  const offending = typescriptFiles(DIRECTORY)
    .filter((file) => readFileSync(file, 'utf8').includes('toolbarwaves'))
    .map((file) => relative(ROOT, file));
  assert.deepEqual(offending, []);
  const button = readFileSync(BUTTON, 'utf8');
  assert.match(button, /WAVES_SERVICE_KEY/);
  assert.match(button, /Reflect\.get/);
});
