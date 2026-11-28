import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FeaturesSection } from '../../src/settings/sections/FeaturesSection.js';
import type { FeatureEntry } from '../../src/settings/sections/FeaturesSection.js';
import { SETTINGS_KEY } from '../../src/settings/SettingsChoices.js';
import type { DomNode } from '../core/dom.js';
import { sectionSetUp, settle, type SectionSetup } from './support.js';

const FEATURES: FeatureEntry[] = [
  { id: 'peek', name: 'Peek', explanation: 'Opens a link in a floating window', enabled: true },
  { id: 'today-archive', name: 'Today archive', explanation: 'Archives old tabs', enabled: false },
  { id: 'copy-url', name: 'Copy URL', explanation: 'Copies the address with a shortcut', enabled: true },
];

const inputs = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.tagName === 'INPUT');
const checkedOf = (input: DomNode): boolean => (input as unknown as { checked: boolean }).checked;

const draw = async (stored?: unknown): Promise<SectionSetup> => {
  const setup = sectionSetUp();
  if (stored !== undefined) {
    setup.storage.items.set(SETTINGS_KEY, JSON.stringify(stored));
  }
  new FeaturesSection({ read: (): Promise<FeatureEntry[]> => Promise.resolve(FEATURES) }).render(setup.element, setup.services);
  await settle();
  return setup;
};

test('lists every module with a switch', async () => {
  const { host } = await draw({ waves: 'ripple', modules: { peek: false } });
  const texts = host.descendants().map((node) => node.textContent);
  FEATURES.forEach((feature) => {
    assert.ok(texts.includes(feature.name));
    assert.ok(texts.includes(feature.explanation));
  });
  assert.deepEqual(inputs(host).map(checkedOf), [false, false, true]);
});

test('writes only the enabled option of a module', async () => {
  const setup = await draw({ waves: 'swell', modules: { peek: false } });
  const box = inputs(setup.host)[1];
  assert.ok(box !== undefined);
  (box as unknown as { checked: boolean }).checked = true;
  box.bubble({ type: 'change', target: box } as unknown as Event);
  await settle();
  const saved: unknown = JSON.parse(setup.storage.items.get(SETTINGS_KEY) ?? '{}');
  assert.deepEqual(saved, { waves: 'swell', modules: { peek: false, 'today-archive': true } });
});

test('puts the switch back when the save fails', async () => {
  const setup = await draw();
  setup.storage.outcome = 'failed';
  const box = inputs(setup.host)[0];
  assert.ok(box !== undefined);
  (box as unknown as { checked: boolean }).checked = false;
  box.bubble({ type: 'change', target: box } as unknown as Event);
  await settle();
  assert.equal(checkedOf(box), true);
});
