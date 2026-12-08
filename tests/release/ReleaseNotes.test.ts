import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReleaseNotes } from '../../scripts/release/ReleaseNotes.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';

const REPO = 'valsar6/VivArcDi';
const notes = new ReleaseNotes();
const compose = (version: string): string => notes.compose(SemanticVersion.parse(version), REPO);

test('release notes carry the beta line below 1.0.0', () => {
  const block = compose('0.87.0');
  assert.match(block, /^## Beta\n/);
  assert.match(block, /VivArcDi is in beta: behavior and interface can still change\./);
  assert.match(block, /What changed in 0\.87\.0:/);
});

test('release notes link the changelog entry', () => {
  const block = compose('0.87.0');
  assert.ok(
    block.includes('https://github.com/valsar6/VivArcDi/blob/main/CHANGELOG.md#0.87.0'),
  );
  assert.match(
    block,
    /\[changelog entry 0\.87\.0\]\(https:\/\/github\.com\/valsar6\/VivArcDi\/blob\/main\/CHANGELOG\.md#0\.87\.0\)/,
  );
});

test('release notes drop the beta line at 1.0.0', () => {
  const block = compose('1.0.0');
  assert.match(block, /^## What changed\n/);
  assert.ok(!/beta/i.test(block));
  assert.match(block, /What changed in 1\.0\.0:/);
});
