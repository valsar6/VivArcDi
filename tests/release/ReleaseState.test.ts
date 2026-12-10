import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PackageNames } from '../../scripts/release/PackageNames.js';
import { ReleaseState } from '../../scripts/release/ReleaseState.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';
import { WorkflowFile } from './support/WorkflowFile.js';

const v = (text: string): SemanticVersion => SemanticVersion.parse(text);
const version = v('0.93.0');
const { dmg, deb } = PackageNames.of(version);
const COMMIT = 'abc123';
const OTHER = 'def456';
const state = (tagCommit: string | null, attached: string[], latest: string | null): ReleaseState => ({
  tagCommit,
  attached,
  latest: latest === null ? null : v(latest),
});

test('a rerun finishes a release that misses packages', () => {
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [], '0.92.0'), version, COMMIT), true);
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [deb], '0.92.0'), version, COMMIT), true);
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [dmg], '0.92.0'), version, COMMIT), true);
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [dmg, deb], '0.93.0'), version, COMMIT), false);
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [dmg, deb], '0.92.0'), version, COMMIT), true);
  assert.equal(ReleaseState.shouldRun(state(COMMIT, [dmg, deb], '0.94.0'), version, COMMIT), false);
  assert.equal(ReleaseState.shouldRun(state(OTHER, [], '0.92.0'), version, COMMIT), false);
  assert.equal(ReleaseState.shouldRun(state(null, [], '0.92.0'), version, COMMIT), false);
});

test('the release job asks the state command before the later jobs run', () => {
  const release = new WorkflowFile('tests.yml').job('release');
  assert.match(release, /run: \$\{\{ steps\.release\.outputs\.run \}\}/);
  assert.match(release, /release -- state /);
});
