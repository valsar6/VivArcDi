import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PreviewPanelView } from '../../../src/modules/folderpreview/PreviewPanelView.js';
import type { PanelContent } from '../../../src/modules/folderpreview/PreviewPanelView.js';
import { PreviewRows } from '../../../src/modules/folderpreview/PreviewRows.js';
import type { PreviewRow } from '../../../src/modules/folderpreview/PreviewRows.js';
import { PreviewSession } from '../../../src/modules/folderpreview/PreviewSession.js';
import { PreviewText } from '../../../src/modules/folderpreview/PreviewText.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomDocument, DomNode } from '../../core/dom.js';
import { SvgDocument } from '../../shared/icons/fakes.js';

const link = (id: string): PreviewRow['link'] => ({ kind: 'link', id, title: `Link ${id}`, url: `https://${id}.example/`, key: `${id}.example`, depth: 0 });

const rect = { top: 100, left: 0, right: 240, bottom: 130 } as DOMRect;
const OPENED = new Date('2026-12-27T10:00:00Z');

function setup(records: Record<string, Date> = {}): { dom: DomDocument; view: PreviewPanelView; activated: string[]; closed: number[]; content: PanelContent } {
  const dom = new SvgDocument();
  dom.defaultView = { innerWidth: 1200, innerHeight: 800 };
  const activated: string[] = [];
  const closed: number[] = [];
  const parent = dom.createElement('div');
  const view = new PreviewPanelView(asDocument(dom), asElement(parent), {
    onActivate: (row): void => void activated.push(row.link.id),
    onClose: (): void => void closed.push(1),
  });
  const rows = PreviewRows.build([link('a'), link('b'), link('c')], { get: (key) => records[key] ?? null });
  const content: PanelContent = { title: 'Hobbies', session: new PreviewSession(rows), texts: PreviewText.of('en'), locale: 'en', now: new Date() };
  return { dom, view, activated, closed, content };
}

function press(panel: DomNode, key: string): void {
  panel.bubble({ type: 'keydown', key, preventDefault: (): void => undefined, stopPropagation: (): void => undefined, target: panel } as unknown as Event);
}

const panelOf = (view: PreviewPanelView, dom: DomDocument): DomNode => {
  assert.ok(view.isOpen);
  const found = dom.createdPanel();
  assert.ok(found);
  return found;
};

test('activates the highlighted tab on Enter', () => {
  const { dom, view, activated, content } = setup();
  view.open(content, { row: rect, bar: rect });
  const panel = panelOf(view, dom);
  press(panel, 'ArrowDown');
  press(panel, 'ArrowDown');
  press(panel, 'Enter');
  assert.deepEqual(activated, ['c']);
});

test('closes on Escape and shows the search field with the focus', () => {
  const { dom, view, closed, content } = setup();
  view.open(content, { row: rect, bar: rect });
  const panel = panelOf(view, dom);
  assert.equal(panel.children[0]?.focused, true);
  assert.equal(panel.children[0]?.getAttribute('placeholder'), 'Search Hobbies…');
  press(panel, 'Escape');
  assert.equal(closed.length, 1);
  view.close();
  assert.equal(view.isOpen, false);
});

test('opens on the side away from the tab bar', () => {
  const { dom, view, content } = setup();
  view.open(content, { row: rect, bar: { left: 960, right: 1200, top: 0 } as DOMRect });
  const panel = panelOf(view, dom);
  assert.equal(panel.properties.get('right'), '240px');
  view.close();
  view.open(content, { row: rect, bar: rect });
  assert.equal(panelOf(view, dom).properties.get('left'), '240px');
});

test('a search with no result shows a sea mark', () => {
  const { dom, view, content } = setup();
  content.session.setQuery('nothing like this');
  view.open(content, { row: rect, bar: rect });
  const empty = panelOf(view, dom).descendants().find((node) => node.className === 'vivarcdi-preview-empty');
  assert.deepEqual(empty?.children.map((child) => child.getAttribute('data-vivarcdi-chart-mark') ?? child.textContent), ['spyglass', content.texts.empty]);
  view.close();
});

function timeTexts(panel: DomNode): string[][] {
  return panel
    .descendants()
    .filter((node) => node.getAttribute('data-vivarcdi-preview-link') !== null)
    .map((row) => row.descendants().filter((node) => node.className === 'vivarcdi-preview-time').map((node) => node.textContent));
}

test('shows never opened only when a shown row has a time', () => {
  const mixed = setup({ 'b.example': OPENED });
  mixed.view.open(mixed.content, { row: rect, bar: rect });
  const rows = timeTexts(panelOf(mixed.view, mixed.dom));
  assert.equal(rows.length, 3);
  assert.notEqual(rows[0]?.[0], mixed.content.texts.never);
  assert.equal(rows[1]?.[0], mixed.content.texts.never);
  assert.equal(rows[2]?.[0], mixed.content.texts.never);
  mixed.view.close();

  const unrecorded = setup();
  unrecorded.view.open(unrecorded.content, { row: rect, bar: rect });
  assert.deepEqual(timeTexts(panelOf(unrecorded.view, unrecorded.dom)), [[], [], []]);
  unrecorded.view.close();
});

test('shows no never opened after a search that leaves only unrecorded rows', () => {
  const { dom, view, content } = setup({ 'b.example': OPENED });
  content.session.setQuery('Link a');
  view.open(content, { row: rect, bar: rect });
  assert.deepEqual(timeTexts(panelOf(view, dom)), [[]]);
  view.close();
});
