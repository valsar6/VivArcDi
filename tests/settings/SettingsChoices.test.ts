import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GuardedStorage } from '../../src/core/boot/GuardedStorage.js';
import { NoticedStorage } from '../../src/core/boot/NoticedStorage.js';
import { Notices } from '../../src/core/dom/Notices.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SETTINGS_KEY, SettingsChoices } from '../../src/settings/SettingsChoices.js';
import { RecordingToast, SilentSink } from '../loader/fakes.js';
import { OutcomeStorage } from '../modules/today/fakes.js';

interface Setup {
  inner: OutcomeStorage;
  toast: RecordingToast;
  sink: SilentSink;
  storage: GuardedStorage;
}

const setUp = (): Setup => {
  const inner = new OutcomeStorage();
  const toast = new RecordingToast();
  const sink = new SilentSink();
  const notices = new Notices(toast);
  const storage = new GuardedStorage(new NoticedStorage(inner, notices), notices, new Logger('test', sink));
  return { inner, toast, sink, storage };
};

const warnings = (sink: SilentSink): unknown[][] => sink.lines.filter((line) => line[0] === 'warn');

test('reads a saved choice back and falls back on a bad one', async () => {
  const { inner, sink, storage } = setUp();
  const saved = new SettingsChoices(storage, false);
  assert.equal(await saved.set({ waves: 'swell', modules: { today: false } }), 'saved');
  const next = new SettingsChoices(storage, false);
  assert.deepEqual(await next.read(), { waves: 'swell', modules: { today: false } });
  assert.deepEqual(warnings(sink), []);
  inner.items.set(SETTINGS_KEY, JSON.stringify({ waves: 7, modules: [] }));
  const bad = new SettingsChoices(storage, false);
  const fallback = await bad.read();
  assert.equal(fallback.waves, 'still-water');
  assert.deepEqual(fallback.modules, {});
  assert.equal(warnings(sink).length, 1);
});

test('writes nothing in a private window', async () => {
  const { inner, storage } = setUp();
  const choices = new SettingsChoices(storage, true);
  const before = await choices.read();
  assert.equal(await choices.set({ waves: 'ripple' }), 'memory');
  assert.equal(inner.items.has(SETTINGS_KEY), false);
  assert.deepEqual(await choices.read(), before);
});

test('shows the save notice and keeps the old choice', async () => {
  const { inner, toast, storage } = setUp();
  const choices = new SettingsChoices(storage, false);
  await choices.set({ waves: 'ripple' });
  inner.outcome = 'failed';
  assert.equal(await choices.set({ waves: 'swell' }), 'failed');
  assert.equal(toast.shown.length, 1);
  assert.equal(toast.shown[0]?.kind, 'error');
  assert.equal((await choices.read()).waves, 'ripple');
});
