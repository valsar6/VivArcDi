import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILTERED_ATTRIBUTE, SEARCHING_ATTRIBUTE, SettingsSearch } from '../../src/settings/SettingsSearch.js';
import { GROUP_TITLE_ATTRIBUTE } from '../../src/settings/sections/FeaturesSection.js';
import { CardGroup } from '../../src/settings/widgets/CardGroup.js';
import { SettingsCard } from '../../src/settings/widgets/SettingsCard.js';
import { SwitchRow } from '../../src/settings/widgets/SwitchRow.js';
import { DomDocument, DomNode, asElement } from '../core/dom.js';

interface Setup {
  main: DomNode;
  field: DomNode;
  type: (text: string) => void;
  redraw: () => void;
  shown: () => string[];
  texts: () => string[];
  clear: DomNode;
  status: DomNode;
}

const document = new DomDocument();

function node(tag: string, text = '', ...children: DomNode[]): DomNode {
  const element = new DomNode(tag, document);
  element.textContent = text;
  element.append(...children);
  return element;
}

const row = (label: string, explanation = ''): DomNode => {
  const host = node('div');
  SwitchRow.render(asElement(host), { label, explanation, checked: true, onChange: (): void => undefined });
  return host.children[0] as DomNode;
};

const cards = (...names: string[]): DomNode => {
  const host = node('div');
  new CardGroup().render(asElement(host), names.map((name) => ({ id: name, name, preview: (): void => undefined })), '', (): void => undefined);
  return host;
};

const group = (title: string, ...rows: DomNode[]): DomNode[] => {
  const host = node('div');
  const name = node('span', title);
  name.setAttribute(GROUP_TITLE_ATTRIBUTE, '');
  host.append(name);
  SettingsCard.render(asElement(host), rows as unknown as HTMLElement[]);
  return [...host.children];
};

const section = (title: string, ...content: DomNode[]): DomNode => node('section', '', node('h2', title), node('p', `About ${title}`), node('div', '', ...content));

function setUp(): Setup {
  const panels = [
    node('div', '', section('Theme', cards('Light', 'Dark')), section('Websites', cards('Light page', 'Auto'))),
    node('div', '', section('Features', ...group('Tabs', row('Peek', 'Opens a link in a floating window'), row('Drag to split view')), ...group('Pages', row('Café')))),
    node('div', '', section('Import from Arc', node('p', 'Choose the file'))),
    node('div', '', section('Troubleshooting', node('pre', 'report'))),
  ];
  const [host, main] = [node('div'), node('main')];
  let redraw = (): void => undefined;
  void new SettingsSearch({ host: asElement(host), main: asElement(main), panels: panels.map(asElement) }, (_elements, onChange) => (redraw = onChange));
  const field = host.children[1] as DomNode;
  const [status, clear] = main.children[0]?.children as [DomNode, DomNode];
  const visible = (parent: DomNode): DomNode[] => parent.children.filter((child) => !child.hasAttribute(FILTERED_ATTRIBUTE)).flatMap((child) => [child, ...visible(child)]);
  const texts = (): string[] => panels.flatMap(visible).map(({ textContent }) => textContent).filter((text) => text !== '');
  return {
    main,
    field,
    status,
    clear,
    texts,
    redraw: () => redraw(),
    shown: () => texts().filter((text) => ['Theme', 'Websites', 'Features', 'Import from Arc', 'Troubleshooting'].includes(text)),
    type: (text): void => {
      field.value = text;
      field.bubble({ type: 'input' } as Event);
    },
  };
}

test('finds an option in any settings tab', () => {
  const { main, status, type, texts, shown } = setUp();
  const everything = texts();
  type('light');
  assert.ok(main.hasAttribute(SEARCHING_ATTRIBUTE));
  assert.deepEqual(shown(), ['Theme', 'Websites']);
  assert.ok(texts().includes('Light page') && !texts().includes('Dark') && !texts().includes('Auto'));
  assert.equal(status.textContent, '2 settings');

  type('  FLOATING peek ');
  assert.deepEqual(texts(), ['Features', 'About Features', 'Tabs', 'Peek', 'Opens a link in a floating window'], 'every word, in the name or the explanation, in any order');
  assert.equal(status.textContent, '1 setting');

  type('cafe');
  assert.ok(texts().includes('Café') && texts().includes('Pages') && !texts().includes('Tabs'), 'accents do not count');

  type('theme');
  assert.ok(texts().includes('Dark'), 'the title of a section shows all of it');
  type('import arc');
  assert.deepEqual(shown(), ['Import from Arc']);
  assert.ok(texts().includes('Choose the file'));

  type('   ');
  assert.ok(!main.hasAttribute(SEARCHING_ATTRIBUTE));
  assert.deepEqual(texts(), everything);
  assert.equal(status.textContent, '');
});

test('says when no setting matches', () => {
  const { main, field, status, clear, type, texts, shown } = setUp();
  const everything = texts();
  assert.ok(clear.hasAttribute('hidden'));
  type('submarine ');
  assert.deepEqual(shown(), []);
  assert.equal(status.getAttribute('role'), 'status');
  assert.equal(status.textContent, 'No setting matches "submarine"');
  assert.equal(clear.textContent, 'Clear search');
  assert.ok(!clear.hasAttribute('hidden'));

  clear.click();
  assert.equal(field.value, '');
  assert.equal(field.focused, true);
  assert.deepEqual(texts(), everything);
  assert.ok(clear.hasAttribute('hidden') && !main.hasAttribute(SEARCHING_ATTRIBUTE));

  type('submarine');
  field.bubble({ type: 'keydown', key: 'Escape' } as KeyboardEvent);
  assert.equal(field.value, '');
  assert.deepEqual(texts(), everything);
});

test('filters again a section that draws itself again', () => {
  const { main, type, redraw, texts } = setUp();
  const themes = main.children[1]?.children[0]?.children[2] as DomNode;
  type('dark');
  themes.replaceChildren(cards('Light', 'Dark', 'Pure Dark'));
  redraw();
  assert.ok(texts().includes('Pure Dark') && !texts().includes('Light'));
  type('');
  themes.replaceChildren(cards('Light'));
  redraw();
  assert.ok(texts().includes('Light'));
});
