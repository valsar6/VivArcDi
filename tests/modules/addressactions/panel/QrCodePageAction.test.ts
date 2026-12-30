import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_FAILURES, PANEL_REASONS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import type { PanelNode } from './fakes.js';
import { button, opened, QR_DATA_URL, settle, TAB } from './pageActionFakes.js';

const copyOf = (slot: PanelNode): PanelNode | null => slot.querySelector('button[data-vivarcdi-qr-copy]');

test('qr code shows the generated image in the panel', async () => {
  const setup = await opened();
  button(setup.slot, 'qr').click();
  await settle();
  assert.deepEqual(setup.tools.calls, [['qrCode', TAB.url, TAB.id]]);
  const box = setup.slot.querySelector('[data-vivarcdi-qr]');
  assert.equal(box?.parent, setup.slot);
  assert.equal(setup.slot.children.at(-1), box);
  assert.equal(box?.querySelector('img')?.getAttribute('src'), QR_DATA_URL);
  assert.equal(box?.querySelector('img')?.getAttribute('alt'), PANEL_TEXTS.qrCode);
  assert.equal(copyOf(setup.slot)?.getAttribute('aria-label'), PANEL_TEXTS.copyImage);
  assert.equal(copyOf(setup.slot)?.textContent, PANEL_TEXTS.copyImage);
  assert.deepEqual(setup.events, []);
  button(setup.slot, 'qr').click();
  await settle();
  assert.equal(setup.slot.querySelectorAll('[data-vivarcdi-qr]').length, 0);
  assert.equal(setup.tools.calls.length, 1);
});

test('copy image puts the png of the qr code on the clipboard', async () => {
  const setup = await opened();
  button(setup.slot, 'qr').click();
  await settle();
  copyOf(setup.slot)?.click();
  await settle();
  assert.equal(copyOf(setup.slot)?.textContent, PANEL_TEXTS.copied);
  const blob = setup.written[0]?.items['image/png'];
  assert.equal(blob?.type, 'image/png');
  assert.equal(await blob?.text(), 'png-bytes');
  assert.deepEqual(setup.logger.errors, []);
});

test('copy image is disabled without clipboard items', async () => {
  const setup = await opened({ withoutClipboardItem: true });
  button(setup.slot, 'qr').click();
  await settle();
  assert.equal(copyOf(setup.slot)?.getAttribute('aria-disabled'), 'true');
  assert.equal(copyOf(setup.slot)?.getAttribute('title'), PANEL_REASONS.noApi);
  assert.equal(setup.slot.querySelector('[data-vivarcdi-reason]')?.textContent, PANEL_REASONS.noApi);
});

test('a qr code or a copy that fails is logged', async () => {
  const unmade = await opened();
  unmade.tools.failing.add('qrCode');
  button(unmade.slot, 'qr').click();
  await settle();
  assert.equal(unmade.slot.querySelector('[data-vivarcdi-qr]'), null);
  assert.equal(unmade.logger.errors[0]?.[0], 'could not make the QR code');
  assert.equal(unmade.status(), PANEL_FAILURES.qrCode);
  const refused = await opened({ writeFails: true });
  button(refused.slot, 'qr').click();
  await settle();
  copyOf(refused.slot)?.click();
  await settle();
  assert.equal(refused.logger.errors[0]?.[0], 'could not copy the QR code image');
  assert.equal(refused.status(), PANEL_FAILURES.copyImage);
  assert.equal(copyOf(refused.slot)?.textContent, PANEL_TEXTS.copyImage);
});

test('a qr code that arrives after the panel is gone is dropped', async () => {
  const setup = await opened();
  button(setup.slot, 'qr').click();
  setup.section.stop();
  await settle();
  assert.equal(setup.slot.querySelector('[data-vivarcdi-qr]'), null);
});

test('escape closes the code and focuses its button', async () => {
  const setup = await opened();
  assert.equal(setup.section.dismissInner?.(), false);
  button(setup.slot, 'qr').click();
  await settle();
  assert.equal(setup.section.dismissInner?.(), true);
  assert.equal(setup.slot.querySelector('[data-vivarcdi-qr]'), null);
  assert.equal(setup.document.activeElement, button(setup.slot, 'qr'));
  assert.equal(setup.section.dismissInner?.(), false);
});
