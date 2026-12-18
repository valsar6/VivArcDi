import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { NO_LAB } from './fakes.js';
import scenario from './scenarios/a-tile-becomes-a-web-panel-in-the-panel-list.live.js';

interface Fake {
  driver: Driver;
  form: { open: boolean };
}

function fakeDriver(listed: boolean): Fake {
  const form = { open: false };
  let panels = 0;
  const answer = (expression: string): unknown => {
    if (expression.includes('dispatchEvent(new Kind')) {
      if (expression.includes('button.close')) form.open = false;
      else if (expression.includes('.panelAddButton')) form.open = true;
      else panels = 1;
      return undefined;
    }
    if (expression.includes('querySelectorAll')) return panels;
    return listed;
  };
  const driver = {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    exists: async (): Promise<boolean> => form.open,
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
  } as unknown as Driver;
  return { driver, form };
}

test('the web panel scenario closes the sidebar popup it opened', async () => {
  const { driver, form } = fakeDriver(true);

  await scenario.run(driver, NO_LAB);

  assert.equal(form.open, false);
});

test('the web panel scenario closes the sidebar popup when its check fails', async () => {
  const { driver, form } = fakeDriver(false);

  await assert.rejects(scenario.run(driver, NO_LAB), /not in vivaldi\.panels\.web\.elements/);

  assert.equal(form.open, false);
});
