import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_ITEMS, PANEL_LOGS, PANEL_REASONS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { filledGrid, installed, settle } from './extensionFakes.js';
import { handle } from './fakes.js';

test('extension menu offers the items of its state', async () => {
  const setup = await filledGrid({
    list: [
      installed('on', { optionsUrl: 'o.html' }),
      installed('off', { enabled: false }),
      installed('pinned'),
    ],
    pins: ['pinned'],
  });
  const labels = (): Array<string | null> =>
    setup.slot.querySelectorAll('button[data-vivarcdi-item]').map((node) => node.textContent);
  setup.open('on');
  assert.deepEqual(setup.items(), ['run', 'pin', 'turn-off', 'options']);
  assert.deepEqual(labels(), [PANEL_ITEMS.run, PANEL_ITEMS.pin, PANEL_ITEMS['turn-off'], PANEL_ITEMS.options]);
  setup.open('off');
  assert.deepEqual(setup.items(), ['pin', 'turn-on']);
  setup.open('pinned');
  assert.deepEqual(setup.items(), ['run', 'unpin', 'turn-off']);
});

test('run in the extension menu runs the action', async () => {
  const setup = await filledGrid({ list: [installed('a')] });
  setup.open('a');
  setup.item('run').click();
  assert.deepEqual(setup.events, ['close', 'run']);
  assert.deepEqual(setup.ran, [['a', handle(setup.anchor)]]);
});

test('turn off and on call set enabled', async () => {
  const setup = await filledGrid({ list: [installed('a')] });
  setup.open('a');
  setup.item('turn-off').focus();
  setup.item('turn-off').click();
  await settle();
  assert.deepEqual(setup.extensions.turned, [['a', false]]);
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-off'), true);
  assert.deepEqual(setup.items(), ['pin', 'turn-on']);
  assert.equal(setup.document.activeElement, setup.item('turn-on'));
  setup.item('turn-on').click();
  await settle();
  assert.deepEqual(setup.extensions.turned, [['a', false], ['a', true]]);
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-off'), false);
  assert.deepEqual(setup.items(), ['run', 'pin', 'turn-off']);
  assert.deepEqual(setup.events, ['changed', 'changed']);
});

test('an extension that cannot be turned off has a disabled item', async () => {
  const setup = await filledGrid({
    list: [installed('locked', { mayDisable: false }), installed('broken')],
    prepare: (extensions) => extensions.failing.add('setEnabled'),
  });
  setup.open('locked');
  assert.equal(setup.item('turn-off').getAttribute('aria-disabled'), 'true');
  assert.equal(setup.item('turn-off').getAttribute('title'), PANEL_REASONS.cannotTurnOff);
  setup.item('turn-off').click();
  assert.deepEqual(setup.extensions.turned, []);
  setup.open('broken');
  setup.item('turn-off').click();
  setup.item('turn-off').click();
  await settle();
  assert.equal(setup.item('turn-off').getAttribute('aria-disabled'), 'true');
  assert.equal(setup.item('turn-off').getAttribute('title'), PANEL_REASONS.changeFailed);
  assert.equal(setup.tile('broken').hasAttribute('data-vivarcdi-off'), false);
  setup.open('broken');
  setup.open('broken');
  assert.equal(setup.item('turn-off').getAttribute('aria-disabled'), 'true');
  assert.deepEqual(setup.logger.errors.map(([message]) => message), [PANEL_LOGS.extensionNotTurned('off', 'broken')]);
  assert.deepEqual(setup.events, []);
});

test('pin and unpin redraw the menu and the dot of the tile', async () => {
  const setup = await filledGrid({ list: [installed('a')], pins: ['gone'] });
  setup.open('a');
  setup.item('pin').click();
  assert.deepEqual(setup.pinned.ids(), ['gone', 'a']);
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-pinned'), true);
  assert.deepEqual(setup.items(), ['run', 'unpin', 'turn-off']);
  setup.item('unpin').click();
  assert.deepEqual(setup.pinned.ids(), ['gone']);
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-pinned'), false);
  assert.deepEqual(setup.items(), ['run', 'pin', 'turn-off']);
});

test('a late answer leaves the menu of another tile open', async () => {
  const setup = await filledGrid({ list: [installed('a'), installed('b')] });
  setup.open('a');
  setup.item('turn-off').click();
  setup.open('b');
  await settle();
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-off'), true);
  assert.equal(setup.tile('b').getAttribute('aria-expanded'), 'true');
  assert.deepEqual(setup.items(), ['run', 'pin', 'turn-off']);
});

test('a change that ends after the stop still reaches the address field', async () => {
  const setup = await filledGrid({ list: [installed('a')] });
  setup.open('a');
  setup.item('turn-off').click();
  setup.grid.stop();
  await settle();
  assert.deepEqual(setup.events, ['changed']);
  assert.equal(setup.tile('a').hasAttribute('data-vivarcdi-off'), false);
});
