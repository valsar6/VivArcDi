import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_ACTIONS_ROW_ATTRIBUTE } from '../../../../src/modules/addressactions/panel/PageActionsRow.js';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { button, FakePageTools, opened, pageActions, settle, TAB } from './pageActionFakes.js';

const IDS = ['share', 'qr', 'translate', 'capture'];

test('page actions are share, qr code, translate and capture', async () => {
  const setup = pageActions();
  const { slot } = setup.open();
  const buttons = slot.querySelectorAll('button');
  assert.deepEqual(
    buttons.map((node) => node.getAttribute('data-vivarcdi-page-action')),
    IDS,
  );
  assert.ok(buttons.every((node) => node.parent === buttons[0]?.parent && node.parent?.parent === slot));
  await settle();
  const names = [PANEL_TEXTS.share, PANEL_TEXTS.qrCode, PANEL_TEXTS.translate, PANEL_TEXTS.capture];
  assert.deepEqual(
    buttons.map((node) => node.getAttribute('aria-label')),
    names,
  );
  assert.deepEqual(
    buttons.map((node) => node.querySelector('span')?.textContent),
    names,
  );
  assert.deepEqual(
    buttons.map((node) => node.innerHTML),
    [PanelIcons.share, PanelIcons.qrCode, PanelIcons.translate, PanelIcons.capture],
  );
  assert.ok(buttons.every((node) => !node.hasAttribute('aria-disabled')));
  assert.deepEqual(setup.logger.warnings, []);
});

test('page action without its api is disabled', async () => {
  const tools = Object.assign(new FakePageTools(), { qrAvailable: false, translationAvailable: false });
  const setup = pageActions({ tools, captureButton: () => null });
  const first = setup.open();
  await settle();
  setup.open();
  await settle();
  const reasons = { qr: PANEL_REASONS.noApi, translate: PANEL_REASONS.noApi, capture: PANEL_REASONS.noStatusBar };
  for (const [id, reason] of Object.entries(reasons)) {
    assert.equal(button(first.slot, id).getAttribute('aria-disabled'), 'true');
    assert.equal(button(first.slot, id).getAttribute('title'), reason);
    button(first.slot, id).click();
  }
  await settle();
  assert.deepEqual(
    first.slot.querySelectorAll('[data-vivarcdi-reason]').map((node) => node.textContent),
    [PANEL_REASONS.noApi, PANEL_REASONS.noStatusBar],
  );
  assert.equal(button(first.slot, 'share').hasAttribute('aria-disabled'), false);
  assert.deepEqual(tools.calls, []);
  assert.deepEqual(setup.events, []);
  assert.deepEqual(setup.logger.warnings, [
    [PANEL_LOGS.pageActionOff('qr', 'vivaldi.utilities.generateQRCode')],
    [PANEL_LOGS.pageActionOff('translate', 'vivaldi.tabsPrivate.revertTranslatePage')],
    [PANEL_LOGS.pageActionOff('capture', 'the CaptureImages button')],
  ]);
});

test('a page action does nothing before the tab is read', async () => {
  let answer: (tab: chrome.tabs.Tab) => void = () => {};
  const setup = pageActions({ tab: () => new Promise((resolve) => (answer = resolve)) });
  const { slot } = setup.open();
  button(slot, 'qr').click();
  assert.deepEqual(setup.tools.calls, []);
  answer(TAB);
  await settle();
  button(slot, 'qr').click();
  assert.equal(setup.tools.calls.length, 1);
});

test('page actions stay idle without a tab and log a tab that cannot be read', async () => {
  const none = await opened({ tab: async () => undefined });
  button(none.slot, 'qr').click();
  assert.deepEqual(none.tools.calls, []);
  const refused = new Error('no tab');
  const failed = await opened({ tab: () => Promise.reject(refused) });
  button(failed.slot, 'qr').click();
  assert.deepEqual(failed.tools.calls, []);
  assert.deepEqual(failed.logger.errors, [['could not read the tab of the page actions', refused]]);
});

test('an outcome that arrives after the panel is gone closes nothing', async () => {
  const setup = await opened({ translated: () => true });
  button(setup.slot, 'translate').click();
  setup.section.stop();
  await settle();
  assert.deepEqual(setup.events, []);
});

test('the page actions row marks itself when it holds an action', () => {
  const setup = pageActions();
  const { slot } = setup.open();
  const row = slot.querySelectorAll('button')[0]?.parent;
  assert.ok(row);
  assert.equal(row.hasAttribute(PAGE_ACTIONS_ROW_ATTRIBUTE), true);
});
