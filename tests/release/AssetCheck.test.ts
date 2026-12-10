import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AssetCheck, FIRST_GUARDED_VERSION } from '../../scripts/release/AssetCheck.js';
import type { ReleaseSummary } from '../../scripts/release/AssetCheck.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';
import { VersionSources } from '../../scripts/release/VersionSources.js';

const NOW = new Date('2026-12-10T12:00:00Z');
const MINUTE = 60_000;
const check = new AssetCheck();
const ago = (minutes: number): Date => new Date(NOW.getTime() - minutes * MINUTE);

function summary(version: string, minutes: number, assets: string[], draft = false): ReleaseSummary {
  return { tag: `v${version}`, publishedAt: ago(minutes), draft, assets };
}

const complete = (version: string, minutes = 120): ReleaseSummary =>
  summary(version, minutes, [`VivArcDi-${version}.dmg`, `vivarcdi_${version}_all.deb`]);

test('the asset check names the release and its missing packages', () => {
  const noDmg = summary('0.93.0', 120, ['vivarcdi_0.93.0_all.deb']);
  const nothing = summary('0.94.0', 120, []);
  const verdict = check.judge([noDmg, nothing, complete('0.92.0')], NOW, null);
  assert.equal(verdict.ok, false);
  const lines = verdict.message.split('\n');
  assert.equal(lines[0], 'v0.93.0 misses VivArcDi-0.93.0.dmg');
  assert.equal(lines[1], 'v0.94.0 misses VivArcDi-0.94.0.dmg, vivarcdi_0.94.0_all.deb');
  assert.equal(lines[2], '2 releases miss packages.');
});

test('releases with both packages pass the asset check', () => {
  const verdict = check.judge([complete('0.93.0'), complete('0.94.0')], NOW, null);
  assert.deepEqual(verdict, { ok: true, message: '2 releases carry both packages.' });
  assert.deepEqual(check.judge([], NOW, null), { ok: true, message: 'No release to check.' });
});

test('old and still building releases are not reported', () => {
  const older = '0.1.0';
  assert.equal(check.judge([summary(older, 120, [])], NOW, null).ok, true);
  assert.equal(check.judge([summary('0.99.0', 120, [], true)], NOW, null).ok, true);
  assert.equal(check.judge([summary('0.99.0', 59, [])], NOW, null).ok, true);
  assert.equal(check.judge([summary('0.99.0', 61, [])], NOW, null).ok, false);
  assert.equal(check.judge([summary('0.99.0', 1, [])], NOW, 'v0.99.0').ok, false);
  assert.equal(check.judge([summary(older, 1, [])], NOW, `v${older}`).ok, true);
});

test('the first guarded version is not above the project version', () => {
  const project = VersionSources.fromDisk(process.cwd()).version();
  assert.equal(SemanticVersion.parse(FIRST_GUARDED_VERSION).isNewerThan(project), false);
});

test('the asset check fails and names a tag that is not a release', () => {
  const verdict = check.judge([complete('0.99.0')], NOW, 'v0.98.0');
  assert.deepEqual(verdict, { ok: false, message: 'v0.98.0 is not a release.' });
  assert.equal(check.judge([], NOW, 'v0.98.0').ok, false);
  assert.equal(check.judge([summary('0.98.0', 1, [], true)], NOW, 'v0.98.0').ok, false);
});
