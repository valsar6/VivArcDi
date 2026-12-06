import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LabelKeys, LinkLabels } from '../../../../src/core/browser/LinkLabels.js';
import { FolderIcons } from '../../../../src/modules/folders/editing/FolderIcons.js';
import { FolderRows } from '../../../../src/modules/folders/view/FolderRows.js';
import { IconPicker, CELL_ATTRIBUTE, GRID_ATTRIBUTE, PICKER_ATTRIBUTE, RESET_ATTRIBUTE, SEARCH_ATTRIBUTE, TAB_ATTRIBUTE, TITLE_ATTRIBUTE } from '../../../../src/shared/icons/IconPicker.js';
import { IconSymbols } from '../../../../src/shared/icons/IconSymbols.js';
import { FolderTree } from '../../../../src/shared/links/FolderTree.js';
import { asDocument, DomDocument } from '../../../core/dom.js';
import type { DomNode } from '../../../core/dom.js';
import { MemoryStorage, settle, silentLogger } from '../../reopen/fakes.js';
import { folder } from '../fakes.js';

const KEY = LabelKeys.bookmark('12');

class PickerDocument extends DomDocument {
  public createElementNS(_namespace: string, tagName: string): DomNode {
    return this.createElement(tagName);
  }
}

function setup(): { dom: PickerDocument; labels: LinkLabels; icons: FolderIcons; row: DomNode } {
  const dom = new PickerDocument();
  dom.defaultView = { innerWidth: 800, innerHeight: 600 };
  const section = dom.createElement('div');
  const row = dom.createElement('div');
  row.setAttribute('data-vivarcdi-folder-id', '12');
  row.rect = { left: 10, right: 110, top: 100, bottom: 130 };
  section.append(dom.createElement('div'), row);
  const labels = LinkLabels.of(new MemoryStorage(), silentLogger());
  const picker = new IconPicker({ document: asDocument(dom), parent: (): Element => dom.parent as unknown as Element, symbols: IconSymbols.all() });
  const icons = new FolderIcons({ section: (): Element => section as unknown as Element, picker, labels });
  return { dom, labels, icons, row };
}

const open = (dom: PickerDocument): DomNode | undefined => dom.created.findLast((node) => node.hasAttribute(PICKER_ATTRIBUTE) && node.parentElement !== null);
const inside = (dom: PickerDocument, attribute: string): DomNode[] => (open(dom)?.descendants() ?? []).filter((node) => node.hasAttribute(attribute));
const cell = (dom: PickerDocument, id: string): DomNode | undefined => inside(dom, CELL_ATTRIBUTE).find((node) => node.getAttribute(CELL_ATTRIBUTE) === id);

test('opens the icon picker of a folder with the icons tab only', async () => {
  const { dom, icons } = setup();
  const done = icons.change('12');
  await settle();
  assert.ok(open(dom));
  assert.equal(inside(dom, TITLE_ATTRIBUTE)[0]?.textContent, 'Icon');
  assert.equal(inside(dom, TAB_ATTRIBUTE).length, 0);
  assert.equal(inside(dom, SEARCH_ATTRIBUTE).length, 0);
  const grid = inside(dom, GRID_ATTRIBUTE).find((node) => node.getAttribute(GRID_ATTRIBUTE) === 'icons');
  assert.deepEqual(grid?.children.filter((node) => node.hasAttribute(CELL_ATTRIBUTE)).map((node) => node.getAttribute(CELL_ATTRIBUTE)), IconSymbols.all().map((symbol) => symbol.id));
  dom.emit('keydown', { key: 'Escape', preventDefault: (): void => undefined, stopPropagation: (): void => undefined });
  await done;
  assert.equal(open(dom), undefined);
});

test('stores the symbol chosen for a folder as its label', async () => {
  const { dom, labels, icons } = setup();
  const done = icons.change('12');
  await settle();
  cell(dom, 'leaf')?.click();
  await done;
  assert.deepEqual(labels.get(KEY), { icon: { symbol: 'leaf' } });
});

test('shows reset only while the folder has an icon and brings back the folder icon', async () => {
  const { dom, labels, icons } = setup();
  let done = icons.change('12');
  await settle();
  assert.equal(inside(dom, RESET_ATTRIBUTE).length, 0);
  cell(dom, 'star')?.click();
  await done;
  const rowsOf = (): ReturnType<typeof FolderRows.build> => FolderRows.build(FolderTree.build([folder('12', 'Hobbies')], 3), { isOpen: () => false, tabFor: () => undefined, labels: (id) => labels.get(LabelKeys.bookmark(id)) });
  assert.deepEqual(rowsOf()[0]?.kind === 'folder' ? rowsOf()[0]?.icon : null, { symbol: 'star' });
  done = icons.change('12');
  await settle();
  const reset = inside(dom, RESET_ATTRIBUTE)[0];
  assert.ok(reset);
  reset.click();
  await done;
  assert.equal(labels.get(KEY), undefined);
  assert.equal(rowsOf()[0]?.kind === 'folder' ? rowsOf()[0]?.icon : null, undefined);
});

test('keeps the other fields of the label when the icon is reset', async () => {
  const { dom, labels, icons } = setup();
  await labels.set(KEY, { name: 'Keep', icon: { symbol: 'star' } });
  const done = icons.change('12');
  await settle();
  inside(dom, RESET_ATTRIBUTE)[0]?.click();
  await done;
  assert.deepEqual(labels.get(KEY), { name: 'Keep' });
});

test('does nothing when the folder row is not on screen', async () => {
  const { dom, icons } = setup();
  await icons.change('99');
  assert.equal(open(dom), undefined);
});
