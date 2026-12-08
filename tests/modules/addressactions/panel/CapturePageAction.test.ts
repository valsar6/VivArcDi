import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_REASONS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { PointerFakes } from '../fakes.js';
import { handle, PanelNode } from './fakes.js';
import { button, opened, settle } from './pageActionFakes.js';
import type { RowSetup } from './pageActionFakes.js';

const pointers = new PointerFakes();

beforeEach(() => pointers.install());
afterEach(() => pointers.restore());

function recordPresses(setup: RowSetup): void {
  Object.assign(setup.capture, {
    dispatchEvent: (event: Event): boolean => {
      setup.events.push(event.type);
      return true;
    },
  });
}

test('capture presses the native capture button', async () => {
  const setup = await opened();
  recordPresses(setup);
  button(setup.slot, 'capture').click();
  await settle();
  assert.deepEqual(setup.events, ['close', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
});

test('capture whose button went away is disabled when clicked', async () => {
  let shown: HTMLElement | null = handle(new PanelNode('button'));
  const setup = await opened({ captureButton: (): HTMLElement | null => shown });
  shown = null;
  button(setup.slot, 'capture').click();
  await settle();
  assert.deepEqual(setup.events, []);
  assert.equal(button(setup.slot, 'capture').getAttribute('title'), PANEL_REASONS.noStatusBar);
  assert.equal(setup.logger.warnings.length, 1);
});
