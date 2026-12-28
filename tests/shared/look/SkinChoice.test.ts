import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKIN_KEY, SkinChoice } from '../../../src/shared/look/SkinChoice.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';
import { OutcomeStorage } from '../../modules/today/fakes.js';
import { silentLogger } from '../../modules/reopen/fakes.js';

test('nothing stored means the option decides', () => {
  const choice = SkinChoice.of(new OutcomeStorage(), silentLogger());
  assert.equal(SKIN_KEY, 'vivarcdi.skin');
  assert.equal(choice.get(), null);
});

test('stores the skin under vivarcdi.skin', async () => {
  const storage = new OutcomeStorage();
  const choice = SkinChoice.of(storage, silentLogger());
  assert.equal(await choice.set('vivaldi'), 'saved');
  assert.equal(storage.items.get(SKIN_KEY), JSON.stringify('vivaldi'));
  assert.equal(choice.get(), 'vivaldi');
  await choice.set('palette');
  assert.equal(storage.items.get(SKIN_KEY), JSON.stringify('palette'));
  assert.equal(choice.get(), 'palette');
});

test('one storage gives one skin', () => {
  const storage = new OutcomeStorage();
  assert.equal(SkinChoice.of(storage, silentLogger()), SkinChoice.of(storage, silentLogger()));
});

test('a stored value that is not a skin means the option decides', () => {
  const storage = new OutcomeStorage();
  storage.items.set(SKIN_KEY, JSON.stringify('neon'));
  assert.equal(SkinChoice.of(storage, silentLogger()).get(), null);
  storage.items.set(SKIN_KEY, 'not json');
  assert.equal(SkinChoice.of(storage, silentLogger()).get(), null);
});

test('tells the listeners of a set and of a change made in another document', async () => {
  const storage = new OutcomeStorage();
  const choice = SkinChoice.of(storage, silentLogger());
  let calls = 0;
  const stop = choice.onChange(() => (calls += 1));
  await choice.set('vivaldi');
  assert.equal(calls, 1);
  storage.changed(SKIN_KEY, JSON.stringify('palette'));
  assert.equal(calls, 2);
  stop();
  storage.changed(SKIN_KEY, JSON.stringify('vivaldi'));
  assert.equal(calls, 2);
});

test('warns once when the skin cannot be saved', async () => {
  const sink = new SilentSink();
  const storage = new OutcomeStorage();
  storage.outcome = 'failed';
  const choice = SkinChoice.of(storage, new Logger('test', sink));
  assert.equal(await choice.set('vivaldi'), 'failed');
  assert.equal(await choice.set('palette'), 'failed');
  assert.equal(sink.lines.filter(([level]) => level === 'warn').length, 1);
});
