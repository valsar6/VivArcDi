import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_FAILURES, PANEL_ITEMS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import type { PanelNode } from './fakes.js';
import { button, opened, settle, TAB } from './pageActionFakes.js';

const items = (slot: PanelNode): Array<Array<string | null>> =>
  slot
    .querySelectorAll('button[data-vivarcdi-item]')
    .map((node) => [node.getAttribute('data-vivarcdi-item'), node.getAttribute('aria-label')]);

const choose = (slot: PanelNode, id: string): void => {
  button(slot, 'share').click();
  slot.querySelector(`button[data-vivarcdi-item="${id}"]`)?.click();
};

test('share uses the system sheet or the fallback menu', async () => {
  const shared: ShareData[] = [];
  const system = await opened({ share: async (data) => void shared.push(data) });
  button(system.slot, 'share').click();
  assert.deepEqual(shared, [{ title: TAB.title, url: TAB.url }]);
  await settle();
  assert.deepEqual(system.events, ['close']);
  assert.equal(system.slot.querySelector('[data-vivarcdi-panel-menu]'), null);

  const fallback = await opened();
  button(fallback.slot, 'share').click();
  await settle();
  assert.equal(fallback.slot.querySelector('[data-vivarcdi-panel-menu="share"]')?.parent, fallback.slot);
  assert.deepEqual(items(fallback.slot), [
    ['copy-link', PANEL_ITEMS['copy-link']],
    ['email', PANEL_ITEMS.email],
  ]);
  assert.deepEqual(fallback.events, []);
  button(fallback.slot, 'share').click();
  assert.equal(fallback.slot.querySelector('[data-vivarcdi-panel-menu]'), null);
});

test('copy link and send by email act and close the panel', async () => {
  const setup = await opened();
  choose(setup.slot, 'copy-link');
  assert.deepEqual(setup.events, ['copy link', 'close']);
  const email = await opened();
  choose(email.slot, 'email');
  await settle();
  assert.deepEqual(email.created, [
    'mailto:?subject=Example%20%26%20more&body=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1%26c%3D2',
  ]);
  assert.deepEqual(email.events, ['close']);
});

test('a cancelled share sheet is silent and any other failure is logged', async () => {
  const cancelled = await opened({ share: () => Promise.reject(new DOMException('cancelled', 'AbortError')) });
  button(cancelled.slot, 'share').click();
  await settle();
  assert.deepEqual(cancelled.logger.errors, []);
  const refusal = new Error('refused');
  const failed = await opened({ share: () => Promise.reject(refusal) });
  button(failed.slot, 'share').click();
  await settle();
  assert.deepEqual(failed.logger.errors, [['could not share the page', refusal]]);
  assert.equal(failed.status(), PANEL_FAILURES.share);
});

test('an email that does not open is logged', async () => {
  const setup = await opened({ createFails: true });
  choose(setup.slot, 'email');
  await settle();
  assert.equal(setup.logger.errors[0]?.[0], 'could not open the email');
  assert.equal(setup.status(), PANEL_FAILURES.email);
  assert.deepEqual(setup.events, []);
});
