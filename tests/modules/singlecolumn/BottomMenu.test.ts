import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BottomMenu } from '../../../src/modules/singlecolumn/BottomMenu.js';
import type { BottomMenuDependencies, MenuRow } from '../../../src/modules/singlecolumn/BottomMenu.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { itemOf, MenuDocument, noTimers } from './fakes.js';
import type { MenuNode } from './fakes.js';

interface Setup {
  document: MenuDocument;
  menu: BottomMenu;
  anchor: DomNode;
  log: string[];
  rows: MenuRow[];
}

function setUp(extra: Partial<BottomMenuDependencies> = {}): Setup {
  const document = new MenuDocument();
  const log: string[] = [];
  const anchor = document.createElement('button');
  document.container.append(anchor);
  const menu = new BottomMenu({
    document: asDocument(document),
    parent: (): Element => asElement(document.browser),
    kind: 'library',
    label: 'Library',
    align: 'start',
    timers: noTimers,
    onClose: (): void => void log.push('closed'),
    ...extra,
  });
  const command = (id: string): MenuRow => ({
    kind: 'command',
    id,
    label: id,
    run: (): void => void log.push(`ran ${id}, focus ${document.activeElement === anchor ? 'anchor' : 'elsewhere'}, menu ${menu.isOpen ? 'open' : 'closed'}`),
  });
  const rows: MenuRow[] = [command('one'), { kind: 'heading', label: 'More' }, command('two'), command('three')];
  return { document, menu, anchor, log, rows };
}

const press = (document: MenuDocument, key: string, target: unknown = document.activeElement): boolean => {
  let prevented = false;
  document.emit('keydown', { key, target, preventDefault: (): void => void (prevented = true), stopPropagation: (): void => undefined });
  return prevented;
};

test('bottom menus close and work by keyboard', () => {
  const { document, menu, anchor, log, rows } = setUp();
  menu.open(asElement(anchor), rows);
  assert.equal(anchor.getAttribute('aria-expanded'), 'true');
  assert.equal(document.activeElement, itemOf(document, 'one'));
  const walk: Array<[string, string]> = [['ArrowDown', 'two'], ['ArrowDown', 'three'], ['ArrowDown', 'one'], ['ArrowUp', 'three'], ['Home', 'one'], ['End', 'three']];
  for (const [key, id] of walk) {
    assert.equal(press(document, key), true);
    assert.equal(document.activeElement, itemOf(document, id), `${key} goes to ${id}`);
  }
  assert.ok(itemOf(document, 'one').tagName === 'BUTTON');
  assert.equal(press(document, 'Escape'), true);
  assert.equal(menu.isOpen, false);
  assert.equal(document.menu(), undefined);
  assert.equal(document.activeElement, anchor);
  assert.equal(anchor.getAttribute('aria-expanded'), 'false');
  assert.equal([...document.listeners.values()].flat().length, 0);

  menu.open(asElement(anchor), rows);
  itemOf(document, 'two').click();
  assert.deepEqual(log, ['closed', 'closed', 'ran two, focus anchor, menu closed']);

  menu.open(asElement(anchor), rows);
  document.emit('mousedown', { target: itemOf(document, 'one') });
  document.emit('mousedown', { target: anchor });
  assert.equal(menu.isOpen, true);
  const elsewhere = document.createElement('div');
  elsewhere.focus();
  document.emit('mousedown', { target: elsewhere });
  assert.equal(menu.isOpen, false);
  assert.equal(document.activeElement, elsewhere);
});

test('leaves alone what belongs to an item outside the menu', () => {
  const popover = {};
  const { document, menu, anchor, rows } = setUp({ owns: (target): boolean => target === popover });
  menu.open(asElement(anchor), rows);
  document.emit('mousedown', { target: popover });
  assert.equal(press(document, 'Escape', popover), false);
  assert.equal(press(document, 'ArrowDown', popover), false);
  assert.equal(menu.isOpen, true);
  menu.close();
});

test('bottom menus return the focus to their button without scrolling the sidebar', () => {
  const { document, menu, anchor, rows } = setUp();
  menu.open(asElement(anchor), rows);
  press(document, 'Escape');
  assert.equal(document.activeElement, anchor);
  assert.deepEqual(anchor.focusOptions, { preventScroll: true });
});

test('closes when a page takes the focus and does not move it back', () => {
  const waiting: Array<() => void> = [];
  const blurs: Array<() => void> = [];
  const { document, menu, anchor, rows } = setUp({ timers: { set: (run): number => waiting.push(run), clear: (): void => undefined } });
  const view = { innerWidth: 1000, innerHeight: 800, addEventListener: (_type: string, listener: () => void): void => void blurs.push(listener), removeEventListener: (): void => undefined };
  document.defaultView = view;
  menu.open(asElement(anchor), rows);
  const page = document.createElement('webview');
  page.focus();
  blurs.forEach((blur) => blur());
  waiting.forEach((run) => run());
  assert.equal(menu.isOpen, false);
  assert.equal(document.activeElement, page);
});

test('opening one bottom menu closes the other', () => {
  const { document, menu, anchor, rows } = setUp();
  const other = new BottomMenu({ document: asDocument(document), parent: (): Element => asElement(document.browser), kind: 'new', label: 'New', align: 'end', timers: noTimers });
  menu.open(asElement(anchor), rows);
  other.open(asElement(anchor), rows);
  assert.equal(menu.isOpen, false);
  assert.equal(document.menu('library'), undefined);
  assert.ok(document.menu('new'));
  assert.equal(anchor.getAttribute('aria-expanded'), 'true');
  other.close();
});

test('opens above the anchor, aligned with one of its edges and inside the window', () => {
  const place = (align: 'start' | 'end', left: number, right: number): Map<string, string> => {
    const { document, menu, anchor, rows } = setUp({ align });
    anchor.rect = { left, right, top: 700, bottom: 728 };
    const create = document.createElement.bind(document);
    document.createElement = (tagName: string): MenuNode => {
      const node = create(tagName);
      node.rect = { left: 0, right: 200, top: 0, bottom: 300 };
      return node;
    };
    menu.open(asElement(anchor), rows);
    const properties = document.menu()?.properties ?? new Map<string, string>();
    menu.close();
    return properties;
  };
  assert.deepEqual([...place('start', 12, 40)], [['bottom', '76px'], ['max-height', '692px'], ['left', '12px']]);
  assert.equal(place('end', 360, 388).get('left'), '188px');
  assert.equal(place('start', 950, 978).get('left'), '796px');
  assert.equal(place('end', 20, 48).get('left'), '4px');
});
