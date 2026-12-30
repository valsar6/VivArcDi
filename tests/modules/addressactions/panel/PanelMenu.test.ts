import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelButton, PanelMenu, setPanelDisabled } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import type { PanelMenuItem, PanelMenuRequest } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { menuPlace } from '../../../../src/modules/addressactions/panel/PanelMenuPlace.js';
import { PANEL_ITEMS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { asNode, handle, PanelDocument, PanelNode } from './fakes.js';

interface Built {
  document: PanelDocument;
  menu: PanelMenu;
  within: PanelNode;
  opener: PanelNode;
  runs: string[];
  request: (items?: PanelMenuItem[]) => PanelMenuRequest;
}

function built(): Built {
  const document = new PanelDocument();
  const within = new PanelNode('section', document);
  const opener = new PanelNode('button', document);
  const runs: string[] = [];
  const item = (id: string): PanelMenuItem => ({ id, label: `${id} label`, run: () => runs.push(id) });
  const request = (items = [item('run'), item('pin')]): PanelMenuRequest => ({
    kind: 'extension',
    title: 'Fixture',
    opener: handle(opener),
    within: handle(within),
    items,
  });
  return {
    document,
    menu: new PanelMenu(document.handle(), handle(new PanelNode('div', document))),
    within,
    opener,
    runs,
    request,
  };
}

const boxesOf = (within: PanelNode): PanelNode[] => within.querySelectorAll('[data-vivarcdi-panel-menu]');

test('panel menu draws a titled box of button items inside its section', () => {
  const { menu, within, opener, runs, request } = built();
  menu.toggle(request());
  const [box] = boxesOf(within);
  assert.ok(box);
  assert.equal(box.parent, within);
  assert.equal(box.getAttribute('data-vivarcdi-panel-menu'), 'extension');
  assert.equal(box.getAttribute('role'), 'menu');
  assert.equal(box.getAttribute('aria-label'), 'Fixture');
  assert.equal(box.querySelector('[data-vivarcdi-menu-title]')?.textContent, 'Fixture');
  assert.equal(opener.getAttribute('aria-expanded'), 'true');
  const items = box.querySelectorAll('button[data-vivarcdi-item]');
  assert.deepEqual(
    items.map((item) => [
      item.getAttribute('data-vivarcdi-item'),
      item.getAttribute('role'),
      item.getAttribute('type'),
      item.getAttribute('aria-label'),
      item.querySelector('span')?.textContent,
    ]),
    [
      ['run', 'menuitem', 'button', 'run label', 'run label'],
      ['pin', 'menuitem', 'button', 'pin label', 'pin label'],
    ],
  );
  items[1]?.click();
  assert.deepEqual(runs, ['pin']);
  assert.equal(boxesOf(within).length, 1);
});

test('panel menu items carry the icon of what they do', () => {
  const { menu, within, request } = built();
  const item = (id: string): PanelMenuItem => ({ id, label: id, run: (): void => undefined });
  menu.show(request([...Object.keys(PANEL_ITEMS), 'other'].map(item)));
  const drawn =
    boxesOf(within)[0]
      ?.querySelectorAll('button')
      .map((node) => node.innerHTML) ?? [];
  assert.equal(drawn.pop(), '');
  assert.equal(drawn.length, Object.keys(PANEL_ITEMS).length);
  assert.ok(drawn.every((markup) => markup.startsWith('<svg')));
});

test('panel menu without an extension has a name and no header', () => {
  const { menu, within, opener } = built();
  for (const [kind, label] of [
    ['share', 'Share'],
    ['more', 'More'],
  ] as const) {
    menu.show({ kind, opener: handle(opener), within: handle(within), items: [] });
    const [box] = boxesOf(within);
    assert.equal(box?.getAttribute('aria-label'), label);
    assert.equal(box?.querySelector('[data-vivarcdi-menu-title]'), null);
  }
});

test('panel menu is one at a time and its opener closes it', () => {
  const { menu, within, opener, request } = built();
  const other = new PanelNode('button');
  menu.toggle(request());
  menu.toggle({ ...request(), opener: handle(other) });
  assert.equal(boxesOf(within).length, 1);
  assert.equal(opener.getAttribute('aria-expanded'), 'false');
  assert.equal(other.getAttribute('aria-expanded'), 'true');
  menu.toggle({ ...request(), opener: handle(other) });
  assert.equal(boxesOf(within).length, 0);
  assert.equal(other.getAttribute('aria-expanded'), 'false');
});

test('panel menu keeps the focus at its place when it is drawn again', () => {
  const { document, menu, within, runs, request } = built();
  menu.show(request());
  boxesOf(within)[0]?.querySelectorAll('button')[1]?.focus();
  const item = (id: string): PanelMenuItem => ({ id, label: id, run: (): void => void runs.push(id) });
  menu.show(request([item('run'), item('unpin')]));
  assert.equal(document.activeElement?.getAttribute('data-vivarcdi-item'), 'unpin');
});

test('an inline menu does not take the focus when it opens', () => {
  const { document, menu, request } = built();
  menu.show({ ...request(), kind: 'more' });
  assert.equal(document.activeElement, null);
});

test('a disabled panel control keeps its reason and ignores activation', () => {
  const { document, menu, within, runs, request } = built();
  menu.show(
    request([{ id: 'turn-off', label: 'Turn off', disabledReason: 'why', run: (): void => void runs.push('off') }]),
  );
  const item = boxesOf(within)[0]?.querySelector('button');
  assert.equal(item?.getAttribute('aria-disabled'), 'true');
  assert.equal(item?.getAttribute('title'), 'why');
  assert.equal(item?.hasAttribute('disabled'), false);
  item?.click();
  assert.equal(runs.length, 0);
  const button = panelButton(document.handle(), 'Capture', () => runs.push('capture'));
  setPanelDisabled(button, 'no status bar');
  asNode(button).click();
  setPanelDisabled(button, null);
  asNode(button).click();
  assert.deepEqual(runs, ['capture']);
  assert.equal(asNode(button).hasAttribute('title'), false);
  assert.equal(asNode(button).hasAttribute('aria-disabled'), false);
});

test('the extension menu opens next to its tile', () => {
  const { menu, document, within, opener, request } = built();
  menu.toggle(request());
  const [box] = boxesOf(within);
  assert.equal(document.activeElement, box?.querySelectorAll('button[data-vivarcdi-item]')[0]);
  assert.deepEqual(
    box?.writes.map(([name]) => name),
    ['top', 'left'],
  );
  assert.equal(menu.dismiss(), true);
  assert.equal(document.activeElement, opener);
  assert.deepEqual(boxesOf(within), []);
});

test('the menu of a tile goes below it, above it or at the bottom edge of the panel', () => {
  const panel = { scrollTop: 100, height: 400, width: 300 };
  const menu = { width: 180, height: 120 };
  const place = (top: number, left: number, height = menu.height): unknown =>
    menuPlace({ panel, menu: { ...menu, height }, tile: { top, bottom: top + 40, left } });
  assert.deepEqual(place(200, 20), { top: 244, left: 20 });
  assert.deepEqual(place(400, 240), { top: 276, left: 112 });
  assert.deepEqual(place(200, 0, 380), { top: 120, left: 8 });
});
