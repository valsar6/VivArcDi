import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PackageNames } from '../../scripts/release/PackageNames.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';

const version = SemanticVersion.parse('0.93.0');

test('PackageNames lists the missing files in a fixed order', () => {
  const { dmg, deb } = PackageNames.of(version);
  assert.equal(dmg, 'VivArcDi-0.93.0.dmg');
  assert.equal(deb, 'vivarcdi_0.93.0_all.deb');
  assert.deepEqual(PackageNames.missing(version, []), [dmg, deb]);
  assert.deepEqual(PackageNames.missing(version, [deb]), [dmg]);
  assert.deepEqual(PackageNames.missing(version, [dmg]), [deb]);
  assert.deepEqual(PackageNames.missing(version, [deb, dmg]), []);
  assert.deepEqual(PackageNames.missing(version, ['VivArcDi-0.92.0.dmg', deb]), [dmg]);
});
