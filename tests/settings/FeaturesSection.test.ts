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

const inputs = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.getAttribute('role') === 'switch');
const switchNamed = (host: DomNode, name: string): DomNode | undefined => {
  const row = host.descendants().find((node) => node.hasAttribute('data-vivarcdi-row') && node.descendants().some((part) => part.textContent === name));
  return row?.descendants().find((node) => node.getAttribute('role') === 'switch');
};
const checkedOf = (input: DomNode): boolean => input.getAttribute('aria-checked') === 'true';

const draw = async (stored?: unknown, features: FeatureEntry[] = FEATURES): Promise<SectionSetup> => {
  const setup = sectionSetUp();
  if (stored !== undefined) {
    setup.storage.items.set(SETTINGS_KEY, JSON.stringify(stored));
  }
  new FeaturesSection({ read: (): Promise<FeatureEntry[]> => Promise.resolve(features) }).render(setup.element, setup.services);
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
  assert.equal(inputs(host).length, FEATURES.length);
  assert.deepEqual(FEATURES.map((feature) => checkedOf(switchNamed(host, feature.name) as DomNode)), [false, false, true]);
});

test('writes only the enabled option of a module', async () => {
  const setup = await draw({ waves: 'swell', modules: { peek: false } });
  const box = switchNamed(setup.host, 'Today archive');
  assert.ok(box !== undefined);
  box.click();
  await settle();
  const saved: unknown = JSON.parse(setup.storage.items.get(SETTINGS_KEY) ?? '{}');
  assert.deepEqual(saved, { waves: 'swell', modules: { peek: false, 'today-archive': true } });
});

test('puts the switch back when the save fails', async () => {
  const setup = await draw();
  setup.storage.outcome = 'failed';
  const box = switchNamed(setup.host, 'Peek');
  assert.ok(box !== undefined);
  box.click();
  await settle();
  assert.equal(checkedOf(box), true);
});

test('colors the feature icon by the group of its module', async () => {
  const entry = (id: string): FeatureEntry => ({ id, name: id, explanation: '', enabled: true });
  const { host } = await draw(undefined, ['peek', 'copy-url', 'workspace-label', 'unlisted-module'].map(entry));

  const rows = host.descendants().filter((node) => node.hasAttribute('data-vivarcdi-row'));
  const groupOf = (name: string): string | null | undefined => {
    const row = rows.find((candidate) => candidate.descendants().some((node) => node.textContent === name));
    return row?.descendants().find((node) => node.hasAttribute('data-vivarcdi-feature-icon'))?.getAttribute('data-vivarcdi-group');
  };
  const cardOf = (name: string): DomNode | null => rows.find((row) => row.descendants().some((node) => node.textContent === name))?.parentElement ?? null;

  assert.equal(groupOf('peek'), 'tabs');
  assert.equal(groupOf('workspace-label'), 'tabs');
  assert.equal(groupOf('copy-url'), 'address-bar');
  assert.equal(groupOf('unlisted-module'), 'neutral');
  assert.equal(cardOf('peek'), cardOf('workspace-label'), 'two modules of a group share a card');
  assert.notEqual(cardOf('peek'), cardOf('copy-url'));
  assert.ok(cardOf('peek')?.hasAttribute('data-vivarcdi-settings-card'));
});
