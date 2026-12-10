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

const GENERATED = "## What's Changed\n* Something by @someone in #1\n";
const version = SemanticVersion.parse('0.93.0');
const DMG = 'VivArcDi-0.93.0.dmg';
const DEB = 'vivarcdi_0.93.0_all.deb';
const DMG_LINE = `- [VivArcDi for macOS (${DMG})](https://github.com/${REPO}/releases/download/v0.93.0/${DMG})`;
const DEB_LINE = `- [VivArcDi for Debian and Ubuntu (${DEB})](https://github.com/${REPO}/releases/download/v0.93.0/${DEB})`;
const refresh = (body: string, attached: string[]): string => notes.refresh(body, version, REPO, attached);
const downloadOf = (text: string): string => text.slice(text.indexOf('## Download'));

test('the download section lists only the attached packages', () => {
  const onlyDeb = refresh(GENERATED, [DEB]);
  assert.equal(downloadOf(onlyDeb), `## Download\n\n${DEB_LINE}\n`);
  assert.ok(onlyDeb.startsWith(compose('0.93.0')));
  assert.equal(downloadOf(refresh(GENERATED, [DMG])), `## Download\n\n${DMG_LINE}\n`);
  const both = refresh(GENERATED, [DEB, DMG]);
  assert.equal(downloadOf(both), `## Download\n\n${DMG_LINE}\n${DEB_LINE}\n`);
  const none = refresh(GENERATED, []);
  assert.ok(!none.includes('## Download'));
  assert.ok(none.includes('## Beta'));
  assert.equal(refresh(refresh(GENERATED, [DEB]), [DEB, DMG]), both);
  assert.equal(refresh(both, [DEB, DMG]), both);
  assert.equal(refresh(refresh(none, []), []), none);
  assert.ok(!refresh(both, [DEB, 'VivArcDi-0.92.0.dmg']).includes(DMG_LINE));
});
