import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PAGE = '<!doctype html>\n<title>Settings</title>\n';

test('builds and installs the settings page file', () => {
  const root = mkdtempSync(join(tmpdir(), 'vivarcdi-build-'));
  try {
    for (const folder of ['settings', 'page', 'styles']) {
      mkdirSync(join(root, 'src', folder), { recursive: true });
    }
    writeFileSync(join(root, 'src', 'settings', 'settings.html'), PAGE);
    execFileSync(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, VIVARCDI_BUILD_ROOT: root } });
    assert.equal(readFileSync(join(root, 'dist', 'settings', 'settings.html'), 'utf8'), PAGE);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('copies the application icon images of the settings page', () => {
  const root = mkdtempSync(join(tmpdir(), 'vivarcdi-build-'));
  try {
    for (const folder of ['settings/icons', 'page', 'styles']) {
      mkdirSync(join(root, 'src', folder), { recursive: true });
    }
    const images = { 'one.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>', 'two.png': 'png-bytes' };
    for (const [name, content] of Object.entries(images)) {
      writeFileSync(join(root, 'src', 'settings', 'icons', name), content);
    }
    execFileSync(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, VIVARCDI_BUILD_ROOT: root } });
    for (const [name, content] of Object.entries(images)) {
      assert.equal(readFileSync(join(root, 'dist', 'settings', 'icons', name), 'utf8'), content);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
