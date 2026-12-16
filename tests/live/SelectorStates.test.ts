import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SELECTOR_STATES } from '../../scripts/live/checks/SelectorStates.js';
import type { SelectorState, StateMap } from '../../scripts/live/checks/SelectorStates.js';
import type { Driver } from '../../scripts/live/Driver.js';

const ADD_BUTTON = '#panels button[data-name="PanelWeb"]';
const ADDRESS_FIELD = '.CustomizePanelPopup input.address';

interface Fake {
  driver: Driver;
  calls: string[];
}

function fakeDriver(barVisible: boolean): Fake {
  const calls: string[] = [];
  const driver = {
    selector: (name: string): string => (name === 'panelAddButton' ? ADD_BUTTON : ADDRESS_FIELD),
    click: async (css: string): Promise<void> => void calls.push(`click ${css}`),
    waitForElement: async (css: string): Promise<void> => void calls.push(`waitForElement ${css}`),
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('dispatchEvent')) {
        calls.push('synthetic press');
        return undefined;
      }
      calls.push('read the panel bar');
      return barVisible;
    },
  } as unknown as Driver;
  return { driver, calls };
}

function webPanelForm(): SelectorState {
  const state = SELECTOR_STATES['web-panel-form'];
  assert.ok(state !== undefined);
  return state;
}

test('opens the web panel form by clicking the bar while it is visible', async () => {
  const { driver, calls } = fakeDriver(true);

  await webPanelForm().enter(driver);

  assert.deepEqual(calls, ['read the panel bar', `click ${ADD_BUTTON}`, `waitForElement ${ADDRESS_FIELD}`]);
});

test('opens the web panel form by pressing its hidden button while the bar is not visible', async () => {
  const { driver, calls } = fakeDriver(false);

  await webPanelForm().enter(driver);

  assert.deepEqual(calls, ['read the panel bar', 'synthetic press', `waitForElement ${ADDRESS_FIELD}`]);
});

test('the harness can enter every state the state file names', () => {
  const states = JSON.parse(readFileSync(join(import.meta.dirname, 'selector-states.json'), 'utf8')) as StateMap;
  const unknown = Object.values(states).filter((entry) => typeof entry === 'string' && SELECTOR_STATES[entry] === undefined);

  assert.deepEqual(unknown, []);
});
