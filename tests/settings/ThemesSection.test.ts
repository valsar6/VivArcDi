import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_ATTRIBUTE, CHECK_ATTRIBUTE } from '../../src/settings/widgets/CardGroup.js';
import { SKIN_LABEL, SKIN_PRIVATE_REASON, SKIN_SAVE_FAILED, THEME_COMMAND, THEMES, ThemesSection } from '../../src/settings/sections/ThemesSection.js';
import { SKIN_KEY } from '../../src/modules/sidebarlook/SkinChoice.js';
import type { DomNode } from '../core/dom.js';
import { sectionSetUp, settle } from './support.js';

const FIVE = ['vivarcdi-light', 'vivarcdi-pink', 'vivarcdi-green', 'vivarcdi-dark', 'vivarcdi-pure-dark'];

const cards = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.hasAttribute(CARD_ATTRIBUTE));
const marked = (host: DomNode): string[] =>
  cards(host).filter((card) => card.descendants().some((part) => part.hasAttribute(CHECK_ATTRIBUTE))).map((card) => card.getAttribute(CARD_ATTRIBUTE) ?? '');
const skinSwitch = (host: DomNode): DomNode => {
  const row = host.descendants().find((node) => node.hasAttribute('data-vivarcdi-row') && node.descendants().some((part) => part.textContent === SKIN_LABEL));
  return row?.descendants().find((node) => node.getAttribute('role') === 'switch') as DomNode;
};
const checked = (box: DomNode): boolean => box.getAttribute('aria-checked') === 'true';

test('marks the current theme among the five', async () => {
  const setup = sectionSetUp({ prefs: { get: (_key, callback): void => callback({ value: 'vivarcdi-dark' }) } });
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  assert.deepEqual(cards(setup.host).map((card) => card.getAttribute(CARD_ATTRIBUTE)), FIVE);
  assert.deepEqual(THEMES.map((theme) => theme.id), FIVE);
  assert.deepEqual(marked(setup.host), ['vivarcdi-dark']);
});

test('writes the theme when the preferences accept it', async () => {
  const setup = sectionSetUp();
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  cards(setup.host)[1]?.click();
  await settle();
  assert.deepEqual(setup.sets, [{ path: 'vivaldi.theme.schedule.enabled', value: 'off' }, { path: 'vivaldi.themes.current', value: 'vivarcdi-pink' }]);
  assert.deepEqual(marked(setup.host), ['vivarcdi-pink']);
});

test('shows the theme apply command when the preferences cannot be set', async () => {
  const setup = sectionSetUp({ prefs: { get: (_key, callback): void => callback({ value: 'vivarcdi-light' }) } });
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  cards(setup.host)[2]?.click();
  await settle();
  assert.deepEqual(marked(setup.host), ['vivarcdi-light']);
  assert.ok(setup.host.descendants().some((node) => node.textContent.includes(THEME_COMMAND)));
});

test('draws the skin switch above the theme cards', async () => {
  const setup = sectionSetUp();
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  const [skinCard, grid] = setup.host.children;
  assert.ok(skinCard?.descendants().some((node) => node === skinSwitch(setup.host)));
  assert.ok(grid?.descendants().some((node) => node.hasAttribute(CARD_ATTRIBUTE)));
  assert.equal(checked(skinSwitch(setup.host)), false);
});

test('shows the skin switch on when the vivaldi skin is stored', async () => {
  const setup = sectionSetUp();
  setup.storage.items.set(SKIN_KEY, JSON.stringify('vivaldi'));
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  assert.equal(checked(skinSwitch(setup.host)), true);
});

test('the skin switch stores the vivaldi skin and palette when turned off', async () => {
  const setup = sectionSetUp();
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  const box = skinSwitch(setup.host);
  box.click();
  await settle();
  assert.equal(setup.storage.items.get(SKIN_KEY), JSON.stringify('vivaldi'));
  assert.equal(checked(box), true);
  box.click();
  await settle();
  assert.equal(setup.storage.items.get(SKIN_KEY), JSON.stringify('palette'));
  assert.equal(checked(box), false);
});

test('puts the skin switch back when the save fails', async () => {
  const setup = sectionSetUp();
  setup.storage.outcome = 'failed';
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  const box = skinSwitch(setup.host);
  box.click();
  await settle();
  assert.equal(checked(box), false);
  assert.ok(setup.host.descendants().some((node) => node.textContent === SKIN_SAVE_FAILED));
});

test('disables the skin switch in a private window', async () => {
  const setup = sectionSetUp({ priv: true });
  new ThemesSection().render(setup.element, setup.services);
  await settle();
  const box = skinSwitch(setup.host);
  assert.equal(box.hasAttribute('disabled'), true);
  assert.ok(setup.host.descendants().some((node) => node.textContent === SKIN_PRIVATE_REASON));
  box.click();
  await settle();
  assert.equal(setup.storage.items.has(SKIN_KEY), false);
  assert.equal(checked(box), false);
});
