import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionIcon } from '../../../../src/modules/addressactions/ExtensionIcon.js';
import { EXTENSION_GRID_ATTRIBUTE } from '../../../../src/modules/addressactions/panel/ExtensionGrid.js';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import { PANEL_LOGS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { filledGrid, installed, OWN_ID, settle, startGrid, WINDOW_ID } from './extensionFakes.js';
import { handle } from './fakes.js';
import type { PanelNode } from './fakes.js';

const tileIds = (slot: PanelNode): Array<string | null> =>
  slot.querySelectorAll('button[data-vivarcdi-extension-tile]').map((tile) => tile.getAttribute('data-extension-id'));

test('extensions section lists every user extension', async () => {
  const { slot, extensions, tile } = await filledGrid({
    list: [installed('a'), installed('theme', { type: 'theme' }), installed(OWN_ID), installed('b')],
    order: ['b', 'a'],
  });
  assert.deepEqual(tileIds(slot), ['b', 'a']);
  assert.equal(extensions.reads, 1);
  const add = slot.querySelector('button[data-vivarcdi-extension-add]');
  assert.ok(add);
  assert.equal(add.getAttribute('aria-label'), PANEL_TEXTS.addExtensions);
  assert.equal(add.getAttribute('title'), PANEL_TEXTS.addExtensions);
  assert.equal(add.innerHTML, PanelIcons.add);
  assert.equal(add.parent, slot);
  assert.equal(slot.children[0], add);
  assert.equal(tile('a').parent, slot.children[1]);
  assert.equal(tile('a').getAttribute('aria-label'), 'Extension a');
  assert.equal(tile('a').getAttribute('title'), 'Extension a');
  assert.equal(tile('a').querySelector('img')?.getAttribute('src'), 'chrome://extension-icon/a/24/1');
  assert.equal(tile('a').querySelector('img')?.getAttribute('alt'), '');
});

test('extension tile shows pinned and turned off states', async () => {
  const { tile, pinned } = await filledGrid({
    list: [installed('a'), installed('b', { enabled: false })],
    pins: ['a', 'gone'],
  });
  assert.equal(tile('a').hasAttribute('data-vivarcdi-pinned'), true);
  assert.equal(tile('a').hasAttribute('data-vivarcdi-off'), false);
  assert.equal(tile('b').hasAttribute('data-vivarcdi-pinned'), false);
  assert.equal(tile('b').hasAttribute('data-vivarcdi-off'), true);
  assert.equal(tile('a').getAttribute('aria-expanded'), 'false');
  assert.deepEqual(pinned.ids(), ['a', 'gone']);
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

test('options and plus open the extension pages', async () => {
  const setup = await filledGrid({ list: [installed('a', { optionsUrl: 'chrome-extension://a/options.html' })] });
  setup.open('a');
  setup.item('options').click();
  await settle();
  assert.deepEqual(setup.extensions.options, [['a', WINDOW_ID]]);
  setup.slot.querySelector('button[data-vivarcdi-extension-add]')?.click();
  await settle();
  assert.deepEqual(setup.created, ['vivaldi://extensions']);
  assert.deepEqual(setup.events, []);
  assert.deepEqual(setup.logger.errors, []);
});

test('a right click on a tile toggles its menu under the grid', async () => {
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
  assert.ok(setup.slot.querySelector('button[data-vivarcdi-extension-add]'));
  await settle();
  assert.deepEqual(tileIds(setup.slot), []);
  assert.ok(setup.slot.querySelector('button[data-vivarcdi-extension-add]'));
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
  setup.slot.querySelector('button[data-vivarcdi-extension-add]')?.click();
  await settle();
  assert.deepEqual(setup.logger.errors.map(([message]) => message).sort(), [
    'could not open the extensions page',
    'could not open the options of extension a',
  ]);
});

test('the extension grid marks itself', async () => {
  const { slot } = await filledGrid();
  assert.equal(slot.children.at(-1)?.hasAttribute(EXTENSION_GRID_ATTRIBUTE), true);
});
