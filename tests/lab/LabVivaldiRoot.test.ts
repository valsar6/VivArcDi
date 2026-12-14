import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { labVivaldiRoot } from '../../scripts/lab/cli.js';

test('the Windows lab reads the Vivaldi installed under LOCALAPPDATA', () => {
  const local = 'C:\\Users\\runner\\AppData\\Local';

  assert.equal(labVivaldiRoot('win32', { LOCALAPPDATA: local }, 'C:\\Users\\runner'), local);
});

test('the Windows lab falls back to the home folder without LOCALAPPDATA', () => {
  assert.equal(labVivaldiRoot('win32', {}, 'C:\\Users\\runner'), join('C:\\Users\\runner', 'AppData', 'Local'));
});

test('the lab downloads the package on Linux and macOS', () => {
  assert.equal(labVivaldiRoot('linux', { LOCALAPPDATA: '/tmp/local' }, '/home/runner'), null);
  assert.equal(labVivaldiRoot('darwin', {}, '/Users/runner'), null);
});
