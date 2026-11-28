import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_KEY } from '../../src/settings/SettingsChoices.js';
import { SettingsOverrides } from '../../src/settings/SettingsOverrides.js';
import { OutcomeStorage } from '../modules/today/fakes.js';

const saved = (modules: Record<string, boolean>): OutcomeStorage => {
  const storage = new OutcomeStorage();
  storage.items.set(SETTINGS_KEY, JSON.stringify({ waves: 'still-water', modules }));
  return storage;
};

test('replaces enabled with the stored switch and keeps every other option', async () => {
  const config = { peek: { enabled: true, widthPercent: 90 }, today: { enabled: false } };
  const result = await new SettingsOverrides().apply(saved({ peek: false, today: true }), false, config);
  assert.deepEqual(result, { peek: { enabled: false, widthPercent: 90 }, today: { enabled: true } });
  assert.equal(config.peek.enabled, true);
});

test('ignores a stored switch for a module config.json does not name', async () => {
  const result = await new SettingsOverrides().apply(saved({ ghost: true }), false, { peek: { enabled: true } });
  assert.deepEqual(result, { peek: { enabled: true } });
});

test('leaves config.json alone in a private window', async () => {
  const result = await new SettingsOverrides().apply(saved({ peek: false }), true, { peek: { enabled: true } });
  assert.deepEqual(result, { peek: { enabled: true } });
});
