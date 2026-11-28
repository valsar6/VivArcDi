import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { CardGroup, CHECK_ATTRIBUTE, type Card } from '../../src/settings/widgets/CardGroup.js';
import { CheckboxRow } from '../../src/settings/widgets/CheckboxRow.js';

const CARDS: Card[] = ['still', 'ripple', 'swell'].map((id) => ({
  id,
  name: `Name of ${id}`,
  preview: (host): void => host.setAttribute('data-preview', id),
}));

const cardsOf = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.tagName === 'BUTTON');
const checked = (host: DomNode): string[] =>
  cardsOf(host).filter((card) => card.descendants().some((part) => part.hasAttribute(CHECK_ATTRIBUTE))).map((card) => card.getAttribute('data-vivarcdi-card') ?? '');

test('marks only the chosen card', () => {
  const document = new DomDocument();
  const host = new DomNode('div', document);
  const chosen: string[] = [];
  const group = new CardGroup();
  group.render(asElement(host), CARDS, 'ripple', (id): void => void chosen.push(id));

  assert.equal(cardsOf(host).length, CARDS.length);
  assert.deepEqual(checked(host), ['ripple']);
  assert.equal(cardsOf(host)[1]?.getAttribute('aria-pressed'), 'true');
  assert.equal(cardsOf(host)[0]?.getAttribute('aria-pressed'), 'false');
  const texts = host.descendants().map((node) => node.textContent);
  CARDS.forEach((card) => assert.ok(texts.includes(card.name)));
  assert.ok(host.descendants().some((node) => node.getAttribute('data-preview') === 'swell'));

  cardsOf(host)[2]?.click();
  assert.deepEqual(chosen, ['swell']);
  assert.deepEqual(checked(host), ['ripple']);

  group.mark('swell');
  assert.deepEqual(checked(host), ['swell']);
  assert.equal(cardsOf(host)[2]?.getAttribute('aria-pressed'), 'true');
  assert.equal(cardsOf(host)[1]?.getAttribute('aria-pressed'), 'false');
});

test('draws a checkbox with its explanation', () => {
  const document = new DomDocument();
  const host = new DomNode('div', document);
  const changes: boolean[] = [];
  new CheckboxRow({
    label: 'Show only the icon',
    explanation: 'Hides the name of the workspace',
    checked: true,
    disabled: false,
    onChange: (value): void => void changes.push(value),
  }).render(asElement(host));

  const parts = host.descendants();
  const label = parts.find((node) => node.tagName === 'LABEL');
  const input = parts.find((node) => node.tagName === 'INPUT');
  const note = parts.find((node) => node.tagName === 'SMALL');
  assert.ok(label !== undefined && input !== undefined && note !== undefined);
  assert.equal(input.getAttribute('type'), 'checkbox');
  assert.equal((input as unknown as { checked: boolean }).checked, true);
  assert.equal(note.textContent, 'Hides the name of the workspace');
  assert.ok(label.descendants().includes(input));
  assert.ok(parts.some((node) => node.textContent === 'Show only the icon'));

  (input as unknown as { checked: boolean }).checked = false;
  input.bubble({ type: 'change', target: input } as unknown as Event);
  assert.deepEqual(changes, [false]);
});
