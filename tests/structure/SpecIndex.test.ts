import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SpecAudit } from './support/SpecAudit.js';
import { SpecFolders } from './support/SpecFolders.js';

const SPECS = fileURLToPath(new URL('../../specs', import.meta.url));

test('the spec folders and the index agree', () => {
  const folders = new SpecFolders(SPECS);
  assert.deepEqual(new SpecAudit().check(folders.readIndex(), folders.read()), []);
});
