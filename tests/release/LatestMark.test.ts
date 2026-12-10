import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LatestMark } from '../../scripts/release/LatestMark.js';
import { PackageNames } from '../../scripts/release/PackageNames.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';

const v = (text: string): SemanticVersion => SemanticVersion.parse(text);
const release = v('0.93.0');
const { dmg, deb } = PackageNames.of(release);

test('only a complete release newer than the latest one becomes latest', () => {
  assert.equal(LatestMark.decide(release, [dmg, deb], v('0.92.0')), 'mark');
  assert.equal(LatestMark.decide(release, [dmg, deb], null), 'mark');
  assert.equal(LatestMark.decide(release, [dmg, deb], v('0.94.0')), 'keep');
  assert.equal(LatestMark.decide(release, [dmg, deb], release), 'keep');
  assert.equal(LatestMark.decide(release, [deb], v('0.92.0')), 'keep');
  assert.equal(LatestMark.decide(release, [dmg], v('0.92.0')), 'keep');
  assert.equal(LatestMark.decide(release, [], v('0.92.0')), 'keep');
  assert.equal(LatestMark.decide(release, [], null), 'keep');
});
