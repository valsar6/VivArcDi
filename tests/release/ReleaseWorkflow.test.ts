import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkflowFile } from './support/WorkflowFile.js';

const tests = new WorkflowFile('tests.yml');

test('a new release is not created as latest', () => {
  const release = tests.job('release');
  assert.match(release, /gh release create "\$\{tag\}".*--latest=false/);
  assert.match(release, /^ {4}needs: test$/m);
  assert.match(release, /run: \$\{\{ steps\.release\.outputs\.run \}\}/);
  assert.match(release, /release -- state --tag "\$\{tag\}" --commit "\$\{GITHUB_SHA\}"/);
});

test('one failed package build does not block the other', () => {
  const upload = tests.job('upload-packages');
  assert.match(upload, /!cancelled\(\)/);
  assert.match(upload, /needs\.package-deb\.result == 'success' \|\| needs\.package-macos\.result == 'success'/);
  assert.match(upload, /needs: \[release, package-deb, package-macos\]/);
  assert.match(upload, /if: needs\.package-deb\.result == 'success'/);
  assert.match(upload, /if: needs\.package-macos\.result == 'success'/);
  assert.ok(!upload.includes('test -f'));
  assert.match(upload, /group: release-assets/);
  assert.match(upload, /release -- refresh-notes/);
  assert.match(upload, /release -- mark-latest/);
});

test('each channel is published when its own package is attached', () => {
  const tap = tests.job('publish-tap');
  const apt = tests.job('publish-apt');
  assert.match(tap, /!cancelled\(\)/);
  assert.match(tap, /needs: \[release, upload-packages\]/);
  assert.match(tap, /needs\.upload-packages\.outputs\.dmg == 'true'/);
  assert.ok(!tap.includes('package-macos') && !tap.includes('package-deb') && !tap.includes('outputs.deb'));
  assert.match(tap, /guard="\$\(npm run -s release -- cask-guard/);
  assert.match(tap, /\[ "\$\{guard\}" = refuse \]/);
  assert.match(apt, /!cancelled\(\)/);
  assert.match(apt, /needs: \[release, upload-packages\]/);
  assert.match(apt, /needs\.upload-packages\.outputs\.deb == 'true'/);
  assert.ok(!apt.includes('package-macos') && !apt.includes('package-deb') && !apt.includes('outputs.dmg'));
});

test('the tap is published with its deploy key', () => {
  const tap = tests.job('publish-tap');
  assert.match(tap, /repository: valsar6\/homebrew-vivarcdi\n\s+ssh-key: \$\{\{ secrets\.HOMEBREW_TAP_DEPLOY_KEY \}\}/);
  assert.equal(tap.split('{{ secrets.HOMEBREW_TAP_DEPLOY_KEY }}').length - 1, 1);
  assert.ok(!tests.text().includes('HOMEBREW_TAP_TOKEN'));
});

test('the asset check runs after a release and every day', () => {
  const check = tests.job('asset-check');
  assert.match(check, /!cancelled\(\)/);
  assert.match(check, /needs: \[release, upload-packages\]/);
  assert.match(check, /release -- assets --tag "\$\{TAG\}"/);
  const daily = new WorkflowFile('release-assets.yml').text();
  assert.match(daily, /schedule:\n\s+- cron: '\d+ \d+ \* \* \*'/);
  assert.match(daily, /release -- assets\b/);
  assert.ok(!daily.includes('assets --tag'));
});
