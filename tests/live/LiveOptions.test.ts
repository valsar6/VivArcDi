import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { LiveOptions } from '../../scripts/live/LiveOptions.js';
import { tempDir } from './fakes.js';

test('parses one extension directory per --extension option', () => {
  const first = tempDir();
  const second = tempDir();

  const options = LiveOptions.parse(['--extension', first, '--extension', second]);

  assert.deepEqual(options.extensions, [resolve(first), resolve(second)]);
});

test('has no extension without the option', () => {
  const options = LiveOptions.parse([]);

  assert.deepEqual(options.extensions, []);
  assert.deepEqual(LiveOptions.launchFlags(options, false), []);
});

test('joins the extension directories in one --load-extension flag', () => {
  const first = tempDir();
  const second = tempDir();
  const options = LiveOptions.parse(['--extension', first, '--extension', second]);

  assert.deepEqual(LiveOptions.launchFlags(options, false), [`--load-extension=${resolve(first)},${resolve(second)}`]);
});

test('keeps the extension flag when the launch retries with --no-sandbox', () => {
  const directory = tempDir();
  const options = LiveOptions.parse(['--extension', directory]);

  assert.deepEqual(LiveOptions.launchFlags(options, true), ['--no-sandbox', `--load-extension=${resolve(directory)}`]);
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
