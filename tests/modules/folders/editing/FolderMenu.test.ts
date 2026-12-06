import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MenuItem, SubmenuItem } from '../../../../src/core/dom/ContextMenu.js';
import { FolderMenu } from '../../../../src/modules/folders/editing/FolderMenu.js';
import { FolderMenuItems } from '../../../../src/modules/folders/editing/FolderMenuItems.js';
import type { FolderActions } from '../../../../src/modules/folders/editing/FolderMenuItems.js';
import { asDocument, DomDocument } from '../../../core/dom.js';

const MAX_DEPTH = 3;

const actionsOf = (calls: string[]): FolderActions => ({
  changeIcon: (id): void => void calls.push(`icon ${id}`),
  newNested: (id): void => void calls.push(`nested ${id}`),
  canNest: (depth): boolean => depth + 1 < MAX_DEPTH,
  rename: (id): void => void calls.push(`rename ${id}`),
  duplicate: (id): void => void calls.push(`duplicate ${id}`),
  moveTo: (id): SubmenuItem => ({ label: 'Move to', items: [{ label: 'Other', run: (): void => void calls.push(`move ${id}`) }] }),
  remove: (id): void => void calls.push(`remove ${id}`),
});

function setup(): { dom: DomDocument; opened: MenuItem[][]; calls: string[] } {
  const dom = new DomDocument();
  const opened: MenuItem[][] = [];
  const calls: string[] = [];
  const items = new FolderMenuItems(actionsOf(calls));
  new FolderMenu({ document: asDocument(dom), menu: { open: (list): void => void opened.push(list), close: (): void => undefined }, items }).attach();
  return { dom, opened, calls };
}

const rightClick = (dom: DomDocument, target: unknown): { prevented: number; stopped: number } => {
  const seen = { prevented: 0, stopped: 0 };
  dom.emit('contextmenu', { target, clientX: 7, clientY: 9, preventDefault: (): number => (seen.prevented += 1), stopPropagation: (): number => (seen.stopped += 1) });
  return seen;
};

const folderRow = (dom: DomDocument, live = false, depth = 0): unknown => {
  const row = dom.createElement('div');
  row.setAttribute('data-vivarcdi-folder-id', '12');
  row.setAttribute('data-vivarcdi-depth', String(depth));
  if (live) {
    row.setAttribute('data-vivarcdi-live-folder', '');
  }
  return row;
};

const shape = (items: MenuItem[]): string[] => items.map((item) => ('separator' in item ? '---' : item.label));

test('opens the folder menu on a right click of a folder row', () => {
  const { dom, opened, calls } = setup();
  const seen = rightClick(dom, folderRow(dom));
  assert.deepEqual(seen, { prevented: 1, stopped: 1 });
  assert.deepEqual(shape(opened[0] ?? []), ['New Nested Folder…', '---', 'Change Icon…', 'Rename…', '---', 'Duplicate', 'Move to', '---', 'Delete']);
  opened[0]?.forEach((item) => ('run' in item ? item.run() : undefined));
  assert.deepEqual(calls, ['nested 12', 'icon 12', 'rename 12', 'duplicate 12', 'remove 12']);
});

test('offers New Nested Folder on a folder row of any depth', () => {
  const { dom, opened, calls } = setup();
  [0, 1].forEach((depth) => rightClick(dom, folderRow(dom, false, depth)));
  assert.equal(opened.length, 2);
  opened.forEach((list) => {
    const [first] = list;
    assert.ok(first !== undefined && 'label' in first && 'run' in first);
    assert.equal(first.label, 'New Nested Folder…');
    assert.equal(first.disabled, false);
    first.run();
  });
  assert.deepEqual(calls, ['nested 12', 'nested 12']);
});

test('disables New Nested Folder on a folder of the last level', () => {
  const { dom, opened } = setup();
  rightClick(dom, folderRow(dom, false, MAX_DEPTH - 1));
  const [first] = opened[0] ?? [];
  assert.ok(first !== undefined && 'label' in first);
  assert.equal(first.label, 'New Nested Folder…');
  assert.equal('disabled' in first && first.disabled, true);
  assert.deepEqual(shape(opened[0] ?? []).slice(1), ['---', 'Change Icon…', 'Rename…', '---', 'Duplicate', 'Move to', '---', 'Delete']);
});

test('runs the folder menu items on a nested folder row', () => {
  const { dom, opened, calls } = setup();
  rightClick(dom, folderRow(dom, false, 2));
  const items = opened[0] ?? [];
  items.forEach((item) => ('run' in item && item.disabled !== true ? item.run() : undefined));
  const moveTo = items.find((item): item is SubmenuItem => 'items' in item);
  moveTo?.items.forEach((item) => ('run' in item ? item.run() : undefined));
  assert.deepEqual(calls, ['icon 12', 'rename 12', 'duplicate 12', 'remove 12', 'move 12']);
});

test('leaves live folder rows to their own menu', () => {
  const { dom, opened } = setup();
  assert.equal(rightClick(dom, folderRow(dom, true)).prevented, 0);
  assert.equal(rightClick(dom, dom.createElement('div')).prevented, 0);
  assert.equal(rightClick(dom, null).prevented, 0);
  assert.deepEqual(opened, []);
});

test('starts editing the name from the folder menu', () => {
  const edited: string[] = [];
  const items = new FolderMenuItems({ ...actionsOf([]), rename: (id): void => void edited.push(id), moveTo: (): null => null }).for('12', 0);
  const rename = items.find((item) => 'label' in item && item.label === 'Rename…');
  assert.ok(rename !== undefined && 'run' in rename);
  rename.run();
  assert.deepEqual(edited, ['12']);
});

test('stops listening on detach', () => {
  const dom = new DomDocument();
  const menu = new FolderMenu({ document: asDocument(dom), menu: { open: (): void => undefined, close: (): void => undefined }, items: { for: (): MenuItem[] => [] } });
  menu.attach();
  menu.detach();
  assert.equal([...dom.listeners.values()].flat().length, 0);
});

test('leaves Move to out when there is no workspace', () => {
  const items = new FolderMenuItems({ ...actionsOf([]), moveTo: (): null => null });
  assert.deepEqual(shape(items.for('12', 0)), ['New Nested Folder…', '---', 'Change Icon…', 'Rename…', '---', 'Duplicate', '---', 'Delete']);
});

test('leaves live folder rows without the nested folder and icon items', () => {
  const { dom, opened } = setup();
  rightClick(dom, folderRow(dom, true));
  assert.deepEqual(opened, []);
  const bookmark = (): MenuItem[] => opened[0] ?? [];
  rightClick(dom, folderRow(dom));
  assert.deepEqual(shape(bookmark()).filter((label) => label === 'New Nested Folder…' || label === 'Change Icon…').length, 2);
});
