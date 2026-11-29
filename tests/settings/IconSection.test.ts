import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_ICONS, ICON_COMMAND } from '../../src/settings/AppIcons.js';
import { IconSection } from '../../src/settings/sections/IconSection.js';
import { CARD_ATTRIBUTE, CHECK_ATTRIBUTE } from '../../src/settings/widgets/CardGroup.js';
import type { DomNode } from '../core/dom.js';
import { sectionSetUp, settle } from './support.js';

const cards = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.hasAttribute(CARD_ATTRIBUTE));
const marked = (host: DomNode): string[] =>
  cards(host).filter((card) => card.descendants().some((part) => part.hasAttribute(CHECK_ATTRIBUTE))).map((card) => card.getAttribute(CARD_ATTRIBUTE) ?? '');
const named = (host: DomNode, tag: string): DomNode | undefined => host.descendants().find((node) => node.tagName.toLowerCase() === tag);

function copierSpy(): { texts: string[]; write: (text: string) => Promise<void> } {
  const texts: string[] = [];
  return { texts, write: (text): Promise<void> => Promise.resolve(void texts.push(text)) };
}

const refuse = (what: string) => (): never => {
  throw new Error(`The Icon section must not call ${what}`);
};

test('lists the application icons as radio cards', () => {
  const setup = sectionSetUp();
  new IconSection(copierSpy()).render(setup.element, setup.services);
  assert.ok(APP_ICONS.length >= 2);
  assert.deepEqual(cards(setup.host).map((card) => card.getAttribute(CARD_ATTRIBUTE)), APP_ICONS.map((icon) => icon.id));
  for (const icon of APP_ICONS) {
    const card = cards(setup.host).find((node) => node.getAttribute(CARD_ATTRIBUTE) === icon.id);
    assert.ok(card?.descendants().some((part) => part.textContent === icon.name));
  }
  assert.deepEqual(marked(setup.host), [APP_ICONS[0]?.id]);
  cards(setup.host)[1]?.click();
  assert.deepEqual(marked(setup.host), [APP_ICONS[1]?.id]);
});

test('shows the command for the chosen application icon and applies nothing', async () => {
  const setup = sectionSetUp({ prefs: { get: refuse('prefs.get'), set: refuse('prefs.set') } });
  const copier = copierSpy();
  new IconSection(copier).render(setup.element, setup.services);
  cards(setup.host)[1]?.click();
  const second = APP_ICONS[1]?.id ?? '';
  assert.equal(named(setup.host, 'pre')?.textContent, ICON_COMMAND(second));
  const copy = setup.host.descendants().find((node) => node.tagName.toLowerCase() === 'button' && !node.hasAttribute(CARD_ATTRIBUTE));
  copy?.click();
  await settle();
  assert.deepEqual(copier.texts, [ICON_COMMAND(second)]);
  assert.deepEqual(setup.sets, []);
  assert.equal(setup.storage.items.size, 0);
});
