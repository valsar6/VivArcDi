import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_ATTRIBUTE, CHECK_ATTRIBUTE } from '../../src/settings/widgets/CardGroup.js';
import { THEME_COMMAND, THEMES, ThemesSection } from '../../src/settings/sections/ThemesSection.js';
import type { DomNode } from '../core/dom.js';
import { sectionSetUp, settle } from './support.js';

const FIVE = ['vivarcdi-light', 'vivarcdi-pink', 'vivarcdi-green', 'vivarcdi-dark', 'vivarcdi-pure-dark'];

const cards = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.hasAttribute(CARD_ATTRIBUTE));
const marked = (host: DomNode): string[] =>
  cards(host).filter((card) => card.descendants().some((part) => part.hasAttribute(CHECK_ATTRIBUTE))).map((card) => card.getAttribute(CARD_ATTRIBUTE) ?? '');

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
