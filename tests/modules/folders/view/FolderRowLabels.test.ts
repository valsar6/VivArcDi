import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LinkLabel } from '../../../../src/core/browser/LinkLabels.js';
import { FolderRowElement, ICON_CLASS } from '../../../../src/modules/folders/view/FolderRowElement.js';
import { FolderRows } from '../../../../src/modules/folders/view/FolderRows.js';
import type { FolderRow, LinkRow, Row, RowSources } from '../../../../src/modules/folders/view/FolderRows.js';
import { FolderTree } from '../../../../src/shared/links/FolderTree.js';
import type { LinkRef, OpenTab } from '../../../../src/shared/links/OpenLinks.js';
import { asDocument } from '../../../core/dom.js';
import type { DomNode } from '../../../core/dom.js';
import { SvgDocument } from '../../../shared/icons/fakes.js';
import { folder, link } from '../fakes.js';

const URL = 'https://mahjongsoul.game.yo-star.com/';
const entries = FolderTree.build([link('11', 'Mahjong Soul', URL)], 3);

const noTab = (): undefined => undefined;
const awayTab = (): OpenTab => ({ tabId: 1, title: 'Log in', key: 'id.atlassian.com/login', favIconUrl: undefined, active: false, unloaded: false });

const rowOf = (labels: Record<string, LinkLabel>, tabFor: (link: LinkRef) => OpenTab | undefined = noTab): LinkRow => {
  const sources: RowSources = { isOpen: () => true, tabFor, labels: (id) => labels[id] };
  const [row] = FolderRows.build(entries, sources);
  assert.equal(row?.kind, 'link');
  return row;
};

const elementOf = (row: LinkRow): DomNode => {
  const document = new SvgDocument();
  const editor = { isEditing: (): boolean => false, field: (): HTMLElement => asDocument(document).createElement('input') };
  return new FolderRowElement(asDocument(document), editor).create(row) as unknown as DomNode;
};

const titleOf = (element: DomNode): string | undefined => element.children[1]?.textContent;

test('shows the chosen symbol of a saved tab', () => {
  const withSymbol = elementOf(rowOf({ '11': { name: 'Game', icon: { symbol: 'star' } } }));
  const [icon] = withSymbol.children;
  assert.equal(icon?.tagName, 'SPAN');
  assert.equal(icon?.className, ICON_CLASS);
  assert.equal(icon?.children[0]?.tagName, 'SVG');
  assert.equal(titleOf(withSymbol), 'Game');

  const without = elementOf(rowOf({}));
  assert.equal(without.children[0]?.tagName, 'IMG');
  assert.equal(titleOf(without), 'Mahjong Soul');
});

test('shows the emoji of a saved tab as text', () => {
  const [icon] = elementOf(rowOf({ '11': { icon: { emoji: '🎮' } } })).children;
  assert.deepEqual([icon?.tagName, icon?.textContent], ['SPAN', '🎮']);
});

test('the name of a label wins over the title of a tab that navigated away', () => {
  const element = elementOf(rowOf({ '11': { name: 'Game' } }, awayTab));
  assert.equal(titleOf(element), 'Game');
  assert.equal(rowOf({}, awayTab).title, 'Log in');
});

test('an unknown symbol draws the favicon', () => {
  const [icon] = elementOf(rowOf({ '11': { icon: { symbol: 'nothing' } } })).children;
  assert.equal(icon?.tagName, 'IMG');
});

test('a stored favicon is drawn instead of the one of the service', () => {
  const favicon = 'https://mahjongsoul.game.yo-star.com/new.png';
  const [icon] = elementOf(rowOf({ '11': { favicon } })).children;
  assert.equal(icon?.getAttribute('src'), favicon);
});

test('the icon of a label wins over its favicon', () => {
  const [icon] = elementOf(rowOf({ '11': { icon: { emoji: '🎮' }, favicon: 'https://x.example/a.png' } })).children;
  assert.equal(icon?.textContent, '🎮');
});

const nodes = [folder('10', 'Hobbies', [folder('12', 'Nix', [link('13', 'Manual', 'https://nixos.org/manual')])]), folder('20', 'Music')];

const folderRows = (labels: Record<string, LinkLabel>, open: string[] = []): FolderRow[] => {
  const sources: RowSources = { isOpen: (id) => open.includes(id), tabFor: noTab, labels: (id) => labels[id] };
  return FolderRows.build(FolderTree.build(nodes, 3), sources).filter((row): row is FolderRow => row.kind === 'folder');
};

const folderElement = (row: Row): DomNode => {
  const document = new SvgDocument();
  const editor = { isEditing: (): boolean => false, field: (): HTMLElement => asDocument(document).createElement('input') };
  return new FolderRowElement(asDocument(document), editor).create(row) as unknown as DomNode;
};

const frameOf = (element: DomNode): DomNode | undefined => element.children[0];
const glyphOf = (element: DomNode): DomNode | undefined => frameOf(element)?.children.find((child) => child.className === 'vivarcdi-folders-folder-glyph');

test('shows the chosen icon on a closed and an open folder row', () => {
  const [closed] = folderRows({ '10': { icon: { symbol: 'star' } } });
  const [open] = folderRows({ '10': { icon: { symbol: 'star' } } }, ['10']);
  assert.deepEqual([closed?.icon, open?.icon], [{ symbol: 'star' }, { symbol: 'star' }]);
  [closed, open].forEach((row) => {
    assert.ok(row);
    const element = folderElement(row);
    assert.equal(glyphOf(element)?.children[0]?.tagName, 'SVG');
    assert.equal(frameOf(element)?.children[0]?.className, 'vivarcdi-folders-folder-icon');
    assert.equal(element.hasAttribute('data-vivarcdi-open'), row.open);
  });
});

test('keeps the icon of a folder through a redraw and a move', () => {
  const labels = { '12': { icon: { symbol: 'moon' } } } satisfies Record<string, LinkLabel>;
  const first = folderRows(labels, ['10']);
  const again = folderRows(labels, ['10']);
  assert.deepEqual(again.map((row) => row.icon), first.map((row) => row.icon));
  assert.deepEqual(first.map((row) => [row.id, row.icon]), [['10', undefined], ['12', { symbol: 'moon' }], ['20', undefined]]);
  const moved = FolderRows.build(FolderTree.build([folder('12', 'Nix', [link('13', 'Manual', 'https://nixos.org/manual')])], 3), { isOpen: () => false, tabFor: noTab, labels: (id) => labels[id as '12'] });
  assert.deepEqual(moved.map((row) => [row.id, row.kind === 'folder' ? row.icon : undefined, row.depth]), [['12', { symbol: 'moon' }, 0]]);
});

test('shows the default folder icon for a sea symbol that is not known', () => {
  const [row] = folderRows({ '10': { icon: { symbol: 'kraken' } } });
  assert.ok(row);
  const element = folderElement(row);
  assert.equal(element.children[0]?.className, 'vivarcdi-folders-folder-icon');
  assert.equal(element.children[0]?.children.length, 0);
  assert.deepEqual(row.icon, { symbol: 'kraken' });
});

test('shows the default folder icon when the icon cannot be used', () => {
  const cases: Array<LinkLabel | undefined> = [undefined, { name: 'Only a name' }, { icon: { emoji: '🎮' } }, { icon: { symbol: 'nothing' } }];
  cases.forEach((label) => {
    const [row] = folderRows(label === undefined ? {} : { '10': label });
    assert.ok(row);
    const element = folderElement(row);
    assert.equal(element.children[0]?.className, 'vivarcdi-folders-folder-icon');
    assert.equal(element.children[0]?.children.length, 0);
  });
  const live = folderElement({ kind: 'folder', id: 'live', title: 'PRs', depth: 0, open: false, live: true, icon: { symbol: 'star' } });
  assert.equal(live.children[0]?.className, 'vivarcdi-folders-live-icon');
});
