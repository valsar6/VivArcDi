import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { LibraryEntries, MENU_ITEM_ATTRIBUTE } from '../../../src/shared/library/LibraryEntries.js';
import type { LibraryEntry } from '../../../src/shared/library/LibraryEntries.js';
import { asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { BUILT_IN, itemOf, itemsOf, libraryButton, MenuDocument, startColumn, withObserver } from './fakes.js';

let restore = (): void => undefined;

beforeEach(() => {
  restore = withObserver();
});

afterEach(() => restore());

function offer(document: MenuDocument, id: LibraryEntry['id'], released: string[] = []): () => void {
  return LibraryEntries.of(asDocument(document)).add({
    id,
    render: (): HTMLElement => {
      const element = document.createElement('button');
      element.setAttribute(MENU_ITEM_ATTRIBUTE, id);
      return element as unknown as HTMLElement;
    },
    release: (): void => void released.push(id),
  });
}

function withPanels(): MenuDocument {
  const document = new MenuDocument();
  [...BUILT_IN].reverse().forEach((name) => document.panelButton(name, name, 'svg'));
  document.panelButton('PanelWeb');
  document.panelButton('WEBPANEL_a', 'Wikipedia', 'img');
  document.panelButton('WEBPANEL_b');
  return document;
}

const idsOf = (document: MenuDocument): Array<string | null> => itemsOf(document.menu()).map((item) => item.getAttribute(MENU_ITEM_ATTRIBUTE));

const labelOf = (item: DomNode): string => item.children.map((child) => child.textContent).join('');

const menuOf = (document: MenuDocument): DomNode => {
  const menu = document.menu();
  assert.ok(menu);
  return menu;
};

const iconOf = (document: MenuDocument, id: string): DomNode | undefined => itemOf(document, id).children[0];

const iconNameOf = (document: MenuDocument, id: string): string | null => iconOf(document, id)?.getAttribute('data-of') ?? null;

const hasHeading = (document: MenuDocument, text: string): boolean => menuOf(document).children.some((row) => row.textContent === text);

test('library lists its items in order', () => {
  const document = withPanels();
  const released: string[] = [];
  offer(document, 'settings', released);
  offer(document, 'archive', released);
  const module = startColumn(document);
  libraryButton(document).click();
  const panels = ['PanelBookmarks', 'PanelDownloads', 'PanelHistory', 'PanelNotes', 'PanelReadingList', 'PanelWindow'];
  assert.deepEqual(idsOf(document), ['archive', ...panels, 'WEBPANEL_a', 'WEBPANEL_b', 'settings']);
  assert.equal(menuOf(document).getAttribute('role'), 'menu');
  assert.equal(menuOf(document).getAttribute('aria-label'), 'Library');
  assert.deepEqual(panels.map((id) => labelOf(itemOf(document, id))), ['Bookmarks', 'Downloads', 'History', 'Notes', 'Reading list', 'Window']);
  assert.equal(iconNameOf(document, 'PanelBookmarks'), 'PanelBookmarks');
  assert.equal(labelOf(itemOf(document, 'WEBPANEL_a')), 'Wikipedia');
  assert.equal(iconNameOf(document, 'WEBPANEL_a'), 'WEBPANEL_a');
  assert.equal(labelOf(itemOf(document, 'WEBPANEL_b')), 'Web panel');
  assert.equal(iconOf(document, 'WEBPANEL_b')?.tagName, 'SVG');
  const rows = menuOf(document).children;
  assert.equal(rows[rows.findIndex((row) => row.textContent === 'Web panels') + 1], itemOf(document, 'WEBPANEL_a'));
  libraryButton(document).click();
  assert.equal(document.menu(), undefined);
  assert.deepEqual(released, ['archive', 'settings']);

  document.withoutWebPanels();
  libraryButton(document).click();
  assert.deepEqual(idsOf(document), ['archive', ...panels, 'settings']);
  assert.equal(hasHeading(document, 'Web panels'), false);
  module.stop();
});

test('a library item opens and closes its panel', () => {
  const document = withPanels();
  const module = startColumn(document);
  for (const name of ['PanelBookmarks', 'WEBPANEL_a']) {
    const button = document.bar.find((candidate) => candidate.getAttribute('data-name') === name);
    for (const [wasOpen, presses] of [[false, 1], [true, 2]] as const) {
      libraryButton(document).click();
      const item = itemOf(document, name);
      assert.equal(item.getAttribute('role'), 'menuitemcheckbox');
      assert.equal(item.getAttribute('aria-checked'), String(wasOpen));
      item.click();
      assert.equal(button?.presses, presses);
      assert.equal(button?.open, !wasOpen);
      assert.equal(document.menu(), undefined);
      assert.equal(libraryButton(document).getAttribute('aria-expanded'), 'false');
    }
  }
  module.stop();
});

test('a panel missing from the bar is a disabled item with one warning', () => {
  const document = new MenuDocument();
  document.panelButton('PanelBookmarks');
  const warnings: string[] = [];
  const module = startColumn(document, warnings);
  libraryButton(document).click();
  const item = itemOf(document, 'PanelNotes');
  assert.equal(item.getAttribute('aria-disabled'), 'true');
  assert.equal(item.getAttribute('title'), "Not in Vivaldi's panel bar");
  item.click();
  assert.ok(document.menu());
  libraryButton(document).click();
  libraryButton(document).click();
  assert.equal(warnings.filter((warning) => warning === 'the library item Notes is off: the panel bar has no "PanelNotes"').length, 1);
  assert.equal(warnings.length, 5);
  module.stop();
});
