import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionIcon } from '../../../../src/modules/addressactions/ExtensionIcon.js';
import { EXTENSION_GRID_ATTRIBUTE } from '../../../../src/modules/addressactions/panel/ExtensionGrid.js';
import { PANEL_LOGS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { filledGrid, installed, OWN_ID, settle, startGrid, WINDOW_ID } from './extensionFakes.js';
import { handle } from './fakes.js';
import type { PanelNode } from './fakes.js';

const grid = (slot: PanelNode, name: string): PanelNode => {
  const node = slot.querySelector(`[data-vivarcdi-extension-grid="${name}"]`);
  assert.ok(node);
  return node;
};

const fold = (slot: PanelNode): PanelNode => {
  const node = slot.querySelector('button[data-vivarcdi-extension-fold]');
  assert.ok(node);
  return node;
};

const tileIds = (slot: PanelNode): Array<string | null> =>
  slot.querySelectorAll('button[data-vivarcdi-extension-tile]').map((tile) => tile.getAttribute('data-extension-id'));

test('extensions section lists every user extension', async () => {
  const { slot, extensions, tile } = await filledGrid({
    list: [installed('a'), installed('theme', { type: 'theme' }), installed(OWN_ID), installed('b')],
    order: ['b', 'a'],
  });
  assert.deepEqual(tileIds(slot), ['b', 'a']);
  assert.equal(extensions.reads, 1);
  const manage = slot.querySelector('button[data-vivarcdi-extension-manage]');
  assert.ok(manage);
  assert.equal(manage.getAttribute('aria-label'), PANEL_TEXTS.manage);
  assert.equal(manage.textContent, PANEL_TEXTS.manage);
  assert.equal(slot.children[1], manage);
  assert.equal(tile('a').parent, grid(slot, 'on'));
  assert.equal(tile('a').getAttribute('aria-label'), 'Extension a');
  assert.equal(tile('a').getAttribute('title'), PANEL_TEXTS.tileHint);
  assert.equal(tile('a').querySelector('img')?.getAttribute('src'), 'chrome://extension-icon/a/24/1');
  assert.equal(tile('a').querySelector('img')?.getAttribute('alt'), '');
});

test('extension tile shows pinned and turned off states', async () => {
  const { tile, pinned, slot } = await filledGrid({
    list: [installed('a'), installed('b', { enabled: false })],
    pins: ['a', 'gone'],
  });
  assert.equal(tile('a').hasAttribute('data-vivarcdi-pinned'), true);
  assert.equal(tile('a').hasAttribute('data-vivarcdi-off'), false);
  assert.equal(tile('b').hasAttribute('data-vivarcdi-pinned'), false);
  assert.equal(tile('b').hasAttribute('data-vivarcdi-off'), true);
  assert.equal(tile('a').parent, grid(slot, 'pinned'));
  assert.equal(tile('b').parent, grid(slot, 'off'));
  assert.equal(tile('a').getAttribute('aria-expanded'), 'false');
  assert.deepEqual(pinned.ids(), ['a', 'gone']);
});

test('turned off extensions are folded', async () => {
  const none = await filledGrid({ list: [installed('a')] });
  assert.equal(fold(none.slot).hasAttribute('hidden'), true);

  const { slot, tile } = await filledGrid({
    list: [installed('x', { enabled: false }), installed('a'), installed('y', { enabled: false })],
    pins: ['y'],
  });
  assert.equal(fold(slot).textContent, PANEL_TEXTS.turnedOff(2));
  assert.equal(fold(slot).getAttribute('aria-expanded'), 'false');
  assert.equal(fold(slot).hasAttribute('hidden'), false);
  assert.equal(grid(slot, 'off').hasAttribute('hidden'), true);
  assert.deepEqual([tile('x').parent, tile('y').parent], [grid(slot, 'off'), grid(slot, 'off')]);
  fold(slot).click();
  assert.equal(fold(slot).getAttribute('aria-expanded'), 'true');
  assert.equal(grid(slot, 'off').hasAttribute('hidden'), false);
  tile('x').fire('contextmenu');
  fold(slot).click();
  assert.equal(grid(slot, 'off').hasAttribute('hidden'), true);
  assert.equal(slot.querySelector('[data-vivarcdi-panel-menu]'), null);
});

test('a tile names its extension and its state', async () => {
  const setup = await filledGrid({
    list: [installed('a'), installed('b', { enabled: false })],
    pins: ['a', 'b'],
  });
  assert.equal(setup.tile('a').getAttribute('aria-label'), 'Extension a, pinned');
  assert.equal(setup.tile('b').getAttribute('aria-label'), 'Extension b, pinned, turned off');
  assert.equal(setup.tile('b').getAttribute('title'), PANEL_TEXTS.tileHint);
  const heading = setup.slot.querySelector('h2');
  for (const [enter, leave] of [
    ['mouseenter', 'mouseleave'],
    ['focus', 'blur'],
  ] as const) {
    setup.tile('a').fire(enter);
    assert.equal(heading?.textContent, 'Extension a');
    setup.tile('a').fire(leave);
    assert.equal(heading?.textContent, PANEL_TEXTS.extensions);
  }
});

test('a tile turned off while the fold is closed is counted and the fold takes the focus', async () => {
  const setup = await filledGrid({ list: [installed('a'), installed('b')] });
  setup.open('a');
  setup.item('turn-off').click();
  await settle();
  assert.equal(setup.tile('a').parent, grid(setup.slot, 'off'));
  assert.equal(fold(setup.slot).textContent, PANEL_TEXTS.turnedOff(1));
  assert.equal(setup.document.activeElement, fold(setup.slot));
  assert.deepEqual(setup.items(), []);
});

test('a click on an extension tile runs its action', async () => {
  const setup = await filledGrid({ list: [installed('a'), installed('off', { enabled: false })] });
  setup.tile('a').click();
  assert.deepEqual(setup.events, ['close', 'run']);
  assert.deepEqual(setup.ran, [['a', handle(setup.anchor)]]);
  assert.deepEqual(setup.items(), []);
  setup.tile('off').click();
  assert.equal(setup.ran.length, 1);
  assert.deepEqual(setup.items(), ['pin', 'turn-on']);
  setup.tile('off').click();
  assert.deepEqual(setup.items(), []);
});

test('a right click on a tile keeps the menu of vivaldi closed', async () => {
  const { tile, ran } = await filledGrid({ list: [installed('a')] });
  assert.deepEqual(tile('a').fire('contextmenu'), { prevented: true, stopped: true });
  assert.deepEqual(ran, []);
});

test('extension tiles show the icon the extension has', async () => {
  const actionIcon = 'data:image/png;base64,iVBORw0KGgo=';
  const { tile } = await filledGrid({
    list: [installed('big', { icons: [{ size: 128, url: '' }] }), installed('action', { icons: [] })],
    order: ['big', 'action'],
    prepare: (extensions) => (extensions.actionIcon = actionIcon),
  });
  const icon = (id: string): PanelNode | null => tile(id).querySelector('img');
  assert.equal(icon('big')?.getAttribute('src'), 'chrome://extension-icon/big/24/1');
  assert.equal(
    icon('big')?.getAttribute('srcset'),
    'chrome://extension-icon/big/24/1 1x, chrome://extension-icon/big/48/1 2x',
  );
  assert.equal(icon('action')?.getAttribute('src'), actionIcon);
});

test('an extension with no icon shows the island', async () => {
  const { tile } = await filledGrid({ list: [installed('bare', { icons: [] }), installed('a')] });
  assert.equal(tile('bare').innerHTML, ExtensionIcon.island(24));
  assert.equal(tile('bare').querySelector('img'), null);
  assert.equal(tile('a').innerHTML, '');
});

test('options and manage open the extension pages', async () => {
  const setup = await filledGrid({ list: [installed('a', { optionsUrl: 'chrome-extension://a/options.html' })] });
  setup.open('a');
  setup.item('options').click();
  await settle();
  assert.deepEqual(setup.extensions.options, [['a', WINDOW_ID]]);
  setup.slot.querySelector('button[data-vivarcdi-extension-manage]')?.click();
  await settle();
  assert.deepEqual(setup.created, ['vivaldi://extensions']);
  assert.deepEqual(setup.events, []);
  assert.deepEqual(setup.logger.errors, []);
});

test('a right click on a tile toggles its menu', async () => {
  const { slot, tile, open } = await filledGrid({ list: [installed('a'), installed('b')] });
  open('a');
  const menu = slot.querySelector('[data-vivarcdi-panel-menu="extension"]');
  assert.equal(menu?.parent, slot);
  assert.equal(slot.children.at(-1), menu);
  assert.equal(menu?.querySelector('[data-vivarcdi-menu-title]')?.textContent, 'Extension a');
  assert.equal(tile('a').getAttribute('aria-expanded'), 'true');
  open('b');
  assert.equal(slot.querySelectorAll('[data-vivarcdi-panel-menu]').length, 1);
  assert.equal(tile('a').getAttribute('aria-expanded'), 'false');
  open('b');
  assert.equal(slot.querySelector('[data-vivarcdi-panel-menu]'), null);
});

test('the add button is there before the list arrives and stays when it cannot be read', async () => {
  const setup = startGrid({ list: [installed('a')], prepare: (extensions) => extensions.failing.add('installed') });
  assert.ok(setup.slot.querySelector('button[data-vivarcdi-extension-manage]'));
  await settle();
  assert.deepEqual(tileIds(setup.slot), []);
  assert.ok(setup.slot.querySelector('button[data-vivarcdi-extension-manage]'));
  assert.equal(setup.logger.errors.length, 1);
  assert.equal(setup.logger.errors[0]?.[0], PANEL_LOGS.extensionsUnread);
});

test('a list that arrives after the stop is dropped', async () => {
  const setup = startGrid({ list: [installed('a')] });
  setup.grid.stop();
  await settle();
  assert.deepEqual(tileIds(setup.slot), []);
});

test('a page of the extensions that does not open is logged', async () => {
  const setup = await filledGrid({
    list: [installed('a', { optionsUrl: 'o.html' })],
    createFails: true,
    prepare: (extensions) => extensions.failing.add('showExtensionOptions'),
  });
  setup.open('a');
  setup.item('options').click();
  setup.slot.querySelector('button[data-vivarcdi-extension-manage]')?.click();
  await settle();
  assert.notEqual(setup.status(), '');
  assert.deepEqual(setup.logger.errors.map(([message]) => message).sort(), [
    'could not open the extensions page',
    'could not open the options of extension a',
  ]);
});

test('the extension grid marks itself', async () => {
  const { slot } = await filledGrid();
  assert.deepEqual(
    slot.querySelectorAll(`[${EXTENSION_GRID_ATTRIBUTE}]`).map((node) => node.getAttribute(EXTENSION_GRID_ATTRIBUTE)),
    ['pinned', 'on', 'off'],
  );
});
