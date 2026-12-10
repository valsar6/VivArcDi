import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CaskGuard } from '../../scripts/release/CaskGuard.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';

const v = (text: string): SemanticVersion => SemanticVersion.parse(text);
const cask = (version: string): string => `cask "vivarcdi" do\n  version "${version}"\n  sha256 "abc"\nend\n`;

test('an older release never replaces a newer cask', () => {
  assert.equal(CaskGuard.allows(v('0.90.0'), cask('0.91.0')), false);
  assert.equal(CaskGuard.allows(v('0.92.0'), cask('0.91.0')), true);
  assert.equal(CaskGuard.allows(v('0.91.0'), cask('0.91.0')), true);
  assert.equal(CaskGuard.allows(v('0.90.0'), null), true);
  assert.equal(CaskGuard.allows(v('0.90.0'), 'cask "vivarcdi" do\nend\n'), true);
  assert.equal(CaskGuard.versionOf(cask('0.91.0'))?.toString(), '0.91.0');
  assert.equal(CaskGuard.versionOf('nothing here'), null);
});
