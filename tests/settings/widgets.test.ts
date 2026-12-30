import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { CardGroup, CHECK_ATTRIBUTE, type Card } from '../../src/settings/widgets/CardGroup.js';
import { SettingsCard } from '../../src/settings/widgets/SettingsCard.js';
import { SwitchRow } from '../../src/settings/widgets/SwitchRow.js';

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

test('puts a drawn check mark before the name of the chosen card', () => {
  const host = new DomNode('div', new DomDocument());
  new CardGroup().render(asElement(host), CARDS, 'ripple', (): void => undefined);
  const [, check, name] = cardsOf(host)[1]?.children as [DomNode, DomNode, DomNode];
  assert.ok(check.hasAttribute(CHECK_ATTRIBUTE));
  assert.equal(check.textContent, '', 'the check mark is drawn, not written');
  assert.equal(name.textContent, 'Name of ripple');
});

const switchOf = (host: DomNode): DomNode => host.descendants().find((node) => node.getAttribute('role') === 'switch') as DomNode;
const marked = (host: DomNode, name: string): DomNode | undefined => host.descendants().find((node) => node.hasAttribute(`data-vivarcdi-${name}`));

function switchHost(options: Partial<Parameters<typeof SwitchRow.render>[1]> = {}): { host: DomNode; changes: boolean[] } {
  const host = new DomNode('div', new DomDocument());
  const changes: boolean[] = [];
  SwitchRow.render(asElement(host), {
    label: 'Show only the icon',
    explanation: 'Hides the name of the workspace',
    checked: true,
    onChange: (value): void => void changes.push(value),
    ...options,
  });
  return { host, changes };
}

test('draws a checkbox with its explanation', () => {
  const { host, changes } = switchHost();

  const note = host.descendants().find((node) => node.tagName === 'SMALL');
  assert.equal(note?.textContent, 'Hides the name of the workspace');
  assert.ok(host.descendants().some((node) => node.textContent === 'Show only the icon'));
  assert.equal(switchOf(host).getAttribute('aria-checked'), 'true');

  switchOf(host).click();
  assert.equal(switchOf(host).getAttribute('aria-checked'), 'false');
  assert.deepEqual(changes, [false]);
});

test('draws an on/off choice as a switch', () => {
  const { host } = switchHost({ checked: false });

  const row = marked(host, 'row');
  const text = marked(host, 'row-text');
  const toggle = switchOf(host);
  assert.ok(row !== undefined && text !== undefined && toggle !== undefined);
  assert.equal(toggle.tagName, 'BUTTON');
  assert.ok(toggle.hasAttribute('data-vivarcdi-switch'));
  assert.equal(toggle.className, '', 'no class is used as a mark');
  assert.equal(toggle.getAttribute('aria-checked'), 'false');
  assert.ok(toggle.descendants().some((node) => node.hasAttribute('data-vivarcdi-knob')));
  assert.ok(row.descendants().includes(toggle) && row.descendants().includes(text));
  assert.ok(text.descendants().some((node) => node.hasAttribute('data-vivarcdi-label') && node.textContent === 'Show only the icon'));
  assert.ok(text.descendants().some((node) => node.hasAttribute('data-vivarcdi-explanation') && node.tagName === 'SMALL'));
  assert.ok(row.children.indexOf(text) < row.children.indexOf(toggle), 'the text is at the left, the toggle at the right');
  assert.equal(host.descendants().filter((node) => node.tagName === 'INPUT').length, 0, 'no checkbox is drawn');
});

test('a disabled switch keeps its state and shows its reason', () => {
  const { host, changes } = switchHost({ disabled: true, reason: 'Not in a private window' });

  const toggle = switchOf(host);
  assert.ok(toggle.hasAttribute('disabled'));
  toggle.click();
  marked(host, 'row-text')?.click();
  assert.equal(toggle.getAttribute('aria-checked'), 'true');
  assert.deepEqual(changes, []);
  assert.equal(marked(host, 'explanation')?.textContent, 'Not in a private window');

  const free = switchHost({ checked: false });
  marked(free.host, 'row-text')?.click();
  assert.equal(switchOf(free.host).getAttribute('aria-checked'), 'true');
  assert.deepEqual(free.changes, [true]);
});

test('draws the rows of a group in one card with separators', () => {
  const host = new DomNode('div', new DomDocument());
  const rows = ['one', 'two', 'three'].map((label) => {
    const staging = new DomNode('div', host.ownerDocument);
    SwitchRow.render(asElement(staging), { label, explanation: '', checked: false, onChange: (): void => undefined });
    return staging.children[0] as DomNode;
  });
  const card = SettingsCard.render(asElement(host), rows.map(asElement)) as unknown as DomNode;

  assert.equal(host.children.length, 1);
  assert.equal(host.children[0], card);
  assert.ok(card.hasAttribute('data-vivarcdi-settings-card'));
  assert.equal(card.className, '', 'no class is used as a mark');
  assert.deepEqual(card.children, rows);
  assert.ok(rows.every((row) => row.hasAttribute('data-vivarcdi-row')), 'the stylesheet draws the hairline between two such rows');
  assert.equal(card.descendants().filter((node) => node.tagName === 'HR').length, 0, 'the widget adds no separator element');
});
