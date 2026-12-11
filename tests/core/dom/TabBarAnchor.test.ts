import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOP_PLACE, TabBarAnchor } from '../../../src/core/dom/TabBarAnchor.js';
import type { AnchorWatcher, BarWatcher } from '../../../src/core/dom/TabBarAnchor.js';
import { BROWSER_SELECTOR, DomDocument, DomNode, asDocument, asElement } from '../dom.js';

interface Setup {
  document: DomDocument;
  anchor: TabBarAnchor;
  changed: () => void;
  watched: () => Node | null;
  moveBar: (className: string) => void;
}

function setup(barClass = 'tabs-left'): Setup {
  const document = new DomDocument();
  document.browserElement = document.createElement('div');
  document.browserElement.className = barClass;
  let notify = (): void => undefined;
  let target: Node | null = null;
  const watch: AnchorWatcher = (watchedTarget, onChange) => {
    target = watchedTarget;
    notify = onChange;
    return () => undefined;
  };
  const watchBar: BarWatcher = () => () => undefined;
  const timing = { schedule: (run: () => void): null => { run(); return null; }, cancel: (): void => undefined };
  const anchor = new TabBarAnchor(asDocument(document), '.list', BROWSER_SELECTOR, { watch, watchBar, timing });
  const moveBar = (className: string): void => {
    if (document.browserElement !== null) {
      document.browserElement.className = className;
    }
    notify();
  };
  return { document, anchor, changed: () => notify(), watched: () => target, moveBar };
}

test('puts sections above the tab list in order, whatever the order they arrive in', () => {
  const { document, anchor } = setup();
  const folders = document.createElement('div');
  const grid = document.createElement('div');
  anchor.add(asElement(folders), 20);
  anchor.add(asElement(grid), 10);
  const host = document.parent.children[0];
  assert.ok(host);
  assert.ok(host.hasAttribute('data-vivarcdi-anchor'));
  assert.equal(host.nextElementSibling, document.list);
  assert.deepEqual(host.children, [grid, folders]);
});

test('the Favorites sections go to a top host before the list host', () => {
  const { document, anchor, changed } = setup();
  const grid = document.createElement('div');
  anchor.add(asElement(grid), 10, TOP_PLACE);
  const top = grid.parentElement;
  assert.ok(top);
  assert.equal(top.getAttribute('data-vivarcdi-anchor'), 'top');
  assert.deepEqual(document.parent.children, [top, document.list]);
  const folders = document.createElement('div');
  anchor.add(asElement(folders), 20);
  const list = folders.parentElement;
  assert.ok(list);
  assert.equal(list.getAttribute('data-vivarcdi-anchor'), '');
  assert.deepEqual(document.parent.children, [top, list, document.list]);
  assert.deepEqual(top.children, [grid]);
  document.parent.remove();
  const container = document.createElement('div');
  container.append(document.list);
  changed();
  assert.deepEqual(container.children, [top, list, document.list]);
});

test('puts the host back when Vivaldi removes it', () => {
  const { document, anchor, changed } = setup();
  const section = document.createElement('div');
  anchor.add(asElement(section), 20);
  document.parent.children[0]?.remove();
  assert.equal(document.parent.children.length, 1);
  changed();
  assert.equal(document.parent.children[0]?.nextElementSibling, document.list);
  assert.equal(section.parentElement, document.parent.children[0]);
});

test('puts the host back when Vivaldi moves the tab list to a new container', () => {
  const { document, anchor, changed, watched } = setup();
  const section = document.createElement('div');
  anchor.add(asElement(section), 10);
  document.parent.remove();
  const container = document.createElement('div');
  container.append(document.list);
  changed();
  assert.equal(watched(), asDocument(document));
  assert.equal(container.children[0]?.hasAttribute('data-vivarcdi-anchor'), true);
  assert.equal(container.children[0]?.nextElementSibling, document.list);
  assert.equal(section.parentElement, container.children[0]);
});

test('removes the host with its last section', () => {
  const { document, anchor } = setup();
  const section = document.createElement('div');
  const grid = document.createElement('div');
  const remove = anchor.add(asElement(section), 20);
  const removeGrid = anchor.add(asElement(grid), 10, TOP_PLACE);
  const top = grid.parentElement;
  remove();
  assert.deepEqual(document.parent.children, [top, document.list]);
  removeGrid();
  assert.deepEqual(document.parent.children, [document.list]);
  const again = anchor.add(asElement(section), 20);
  anchor.add(asElement(grid), 10, TOP_PLACE)();
  assert.deepEqual(document.parent.children, [section.parentElement, document.list]);
  again();
  assert.deepEqual(document.parent.children, [document.list]);
});

test('refuses to add a section when the tab list is missing', () => {
  const { document, anchor } = setup();
  document.list.remove();
  assert.throws(() => anchor.add(asElement(document.createElement('div')), 20));
});

test('the tab bar anchor writes its mark only when it is missing', () => {
  const { document, anchor, changed } = setup();
  const section = document.createElement('div');
  anchor.add(asElement(section), 20);
  anchor.add(asElement(document.createElement('div')), 10, TOP_PLACE);
  const host = document.parent.children[0];
  assert.ok(host?.hasAttribute('data-vivarcdi-anchor'));
  const original = Reflect.get<DomNode, 'setAttribute'>(DomNode.prototype, 'setAttribute');
  let marks = 0;
  DomNode.prototype.setAttribute = function (this: DomNode, name: string, value: string): void {
    if (name === 'data-vivarcdi-anchor') { marks += 1; }
    original.call(this, name, value);
  };
  try {
    changed();
    assert.equal(marks, 0);
  } finally {
    DomNode.prototype.setAttribute = original;
  }
});

test('the anchor takes no space in a horizontal bar', () => {
  for (const bar of ['', 'tabs-off']) {
    const { document, anchor } = setup(bar);
    anchor.add(asElement(document.createElement('div')), 10);
    assert.deepEqual(document.parent.children, [document.list]);
  }
});

test('the sidebar sections stay out of a horizontal bar', () => {
  const { document, anchor, moveBar } = setup('');
  const grid = document.createElement('div');
  const folders = document.createElement('div');
  anchor.add(asElement(grid), 10, TOP_PLACE);
  anchor.add(asElement(folders), 20);
  moveBar('tabs-left');
  assert.equal(document.parent.children.length, 3);
  moveBar('theme-dark');
  assert.equal(grid.parentElement, null);
  assert.equal(folders.parentElement, null);
  assert.deepEqual(document.parent.children, [document.list]);
});

test('an unreadable bar position keeps the sections out', () => {
  const { document, anchor, changed } = setup();
  document.browserElement = null;
  const section = document.createElement('div');
  anchor.add(asElement(section), 10);
  changed();
  assert.equal(section.parentElement, null);
  assert.deepEqual(document.parent.children, [document.list]);
});

test('the sections follow a move of the bar', () => {
  const { document, anchor, moveBar } = setup('');
  const grid = document.createElement('div');
  const folders = document.createElement('div');
  anchor.add(asElement(folders), 20);
  anchor.add(asElement(grid), 10);
  moveBar('tabs-left');
  const host = document.parent.children[0];
  assert.ok(host);
  assert.ok(host.hasAttribute('data-vivarcdi-anchor'));
  assert.equal(host.nextElementSibling, document.list);
  assert.deepEqual(host.children, [grid, folders]);
  moveBar('tabs-right');
  assert.equal(document.parent.children[0], host);
  moveBar('');
  assert.deepEqual(document.parent.children, [document.list]);
  assert.equal(grid.parentElement, null);
  moveBar('tabs-left');
  assert.deepEqual(document.parent.children[0]?.children, [grid, folders]);
});

test('a section removed in a horizontal bar does not come back', () => {
  const { document, anchor, moveBar } = setup('');
  const section = document.createElement('div');
  const remove = anchor.add(asElement(section), 10);
  remove();
  moveBar('tabs-left');
  assert.deepEqual(document.parent.children, [document.list]);
});

test('the anchor watches the class of the browser until its last section goes', () => {
  const document = new DomDocument();
  document.browserElement = document.createElement('div');
  document.browserElement.className = 'tabs-left';
  const watched: Array<{ target: Element; stopped: boolean }> = [];
  const watchBar: BarWatcher = (target) => {
    const entry = { target, stopped: false };
    watched.push(entry);
    return () => {
      entry.stopped = true;
    };
  };
  const timing = { schedule: (run: () => void): null => { run(); return null; }, cancel: (): void => undefined };
  const anchor = new TabBarAnchor(asDocument(document), '.list', BROWSER_SELECTOR, { watch: (): (() => void) => () => undefined, watchBar, timing });
  const remove = anchor.add(asElement(document.createElement('div')), 10);
  const removeLast = anchor.add(asElement(document.createElement('div')), 20);
  assert.equal(watched.length, 1);
  assert.equal(watched[0]?.target, document.browserElement as unknown as Element);
  remove();
  assert.equal(watched[0]?.stopped, false);
  removeLast();
  assert.equal(watched[0]?.stopped, true);
});
