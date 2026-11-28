import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { SETTLE_MS, TOLERANCE } from './column.js';

interface Box {
  width: number;
  height: number;
}

interface Sizes {
  field: Box;
  row: Box;
  input: Box;
}

const scenario: Scenario = {
  name: 'address buttons keep the field size',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await waitForButtons(driver, 'the field cannot be measured with and without the buttons');
      const group = JSON.stringify(`${TAB_BAR_FIELD} ${GROUP}`);
      const box = JSON.stringify(driver.selector('addressFieldBox'));
      const measure = (): Promise<Sizes> => driver.evaluate<Sizes>(`(() => {
        const size = (element) => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height });
        const field = document.querySelector(${box}).closest('[data-name="AddressField"]');
        return { field: size(field), row: size(field.parentElement), input: size(field.querySelector('input')) };
      })()`);
      const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      const shown = await measure();
      await driver.evaluate(`document.querySelector(${group}).style.display = 'none'`);
      let hidden: Sizes;
      try {
        await wait();
        hidden = await measure();
      } finally {
        await driver.evaluate(`document.querySelector(${group}).style.removeProperty('display')`);
      }
      for (const part of ['field', 'row'] as const) {
        for (const side of ['width', 'height'] as const) {
          if (Math.abs(shown[part][side] - hidden[part][side]) > TOLERANCE) {
            throw new Error(`the ${part} ${side} is ${shown[part][side]}px with the buttons and ${hidden[part][side]}px without`);
          }
        }
      }
      if (shown.input.width <= 0 || shown.input.height <= 0) {
        throw new Error(`the input of the field has no room with the buttons: ${JSON.stringify(shown.input)}`);
      }
    });
  },
};

export default scenario;
