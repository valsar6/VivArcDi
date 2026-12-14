import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { LiveOptions } from '../../scripts/live/LiveOptions.js';
import { tempDir } from './fakes.js';

const LAB_FLAGS = [
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--lang=en-US',
];

test('parses one extension directory per --extension option', () => {
  const first = tempDir();
  const second = tempDir();

  const options = LiveOptions.parse(['--extension', first, '--extension', second]);

  assert.deepEqual(options.extensions, [resolve(first), resolve(second)]);
});

test('has no extension without the option', () => {
  const options = LiveOptions.parse([]);

  assert.deepEqual(options.extensions, []);
  assert.deepEqual(LiveOptions.launchFlags(options, false, 'linux'), LAB_FLAGS);
});

test('switches the native occlusion calculation off on Windows only', () => {
  const options = LiveOptions.parse([]);
  const occlusion = '--disable-features=CalculateNativeWinOcclusion';

  assert.deepEqual(LiveOptions.launchFlags(options, false, 'win32'), [...LAB_FLAGS, occlusion]);
  assert.equal(LiveOptions.launchFlags(options, true, 'win32').includes(occlusion), true);
  assert.equal(LiveOptions.launchFlags(options, false, 'linux').includes(occlusion), false);
  assert.equal(LiveOptions.launchFlags(options, false, 'darwin').includes(occlusion), false);
});

test('joins the extension directories in one --load-extension flag', () => {
  const first = tempDir();
  const second = tempDir();
  const options = LiveOptions.parse(['--extension', first, '--extension', second]);

  assert.deepEqual(LiveOptions.launchFlags(options, false, 'linux'), [...LAB_FLAGS, `--load-extension=${resolve(first)},${resolve(second)}`]);
});

test('keeps the extension flag when the launch retries with --no-sandbox', () => {
  const directory = tempDir();
  const options = LiveOptions.parse(['--extension', directory]);

  assert.deepEqual(LiveOptions.launchFlags(options, true, 'linux'), [...LAB_FLAGS, '--no-sandbox', `--load-extension=${resolve(directory)}`]);
});

test('harness starts the lab Vivaldi with automatic updates off', () => {
  const directory = tempDir();
  const plain = LiveOptions.parse([]);
  const extended = LiveOptions.parse(['--extension', directory]);
  const off = ['-SUEnableAutomaticChecks', 'NO'];

  assert.deepEqual(LiveOptions.launchFlags(plain, false, 'darwin'), [...LAB_FLAGS, ...off]);
  assert.deepEqual(LiveOptions.launchFlags(extended, true, 'darwin'), [...LAB_FLAGS, '--no-sandbox', `--load-extension=${resolve(directory)}`, ...off]);
  assert.deepEqual(LiveOptions.launchFlags(extended, false, 'darwin').slice(-2), off);
  assert.equal(LiveOptions.launchFlags(extended, true, 'linux').some((flag) => off.includes(flag)), false);
});

test('rejects a missing extension directory before Vivaldi starts', () => {
  assert.throws(() => LiveOptions.parse(['--extension', '/no/such/extension']), /extension directory .*\/no\/such\/extension.* does not exist/);
});

test('keeps the other options as before', () => {
  const options = LiveOptions.parse(['--only', 'a', '--no-sandbox', '--channel', 'snapshot', '--probe', 'p.js']);

  assert.deepEqual(options.only, ['a']);
  assert.equal(options.noSandbox, true);
  assert.equal(options.probe, 'p.js');
  assert.equal(options.lab.channel, 'snapshot');
});
