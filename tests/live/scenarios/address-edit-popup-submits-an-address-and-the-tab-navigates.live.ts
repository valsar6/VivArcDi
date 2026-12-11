import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, activeUrl, revertAddressFields, withAddressInTabBar } from './addressActions.js';
import { closePanel, openPanel, settleTypedText, typeText } from './addressEdit.js';

const ADDRESS = 'example.com';
const TARGET = 'https://example.com';
const INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const NAVIGATE_WAIT_MS = 15_000;
const POLL_MS = 100;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const onTarget = (url: string): boolean => {
  try {
    return new URL(url).origin === TARGET;
  } catch {
    return false;
  }
};

async function waitForAddress(driver: Driver): Promise<void> {
  const deadline = Date.now() + NAVIGATE_WAIT_MS;
  while (!onTarget(await activeUrl(driver))) {
    if (Date.now() > deadline) {
      throw new Error(`the active tab did not reach ${TARGET}; it is ${await activeUrl(driver)}`);
    }
    await pause(POLL_MS);
  }
}

const scenario: Scenario = {
  name: 'address edit popup submits an address and the tab navigates',
  spec: '082',
  run: async (driver) => {
    let passed = false;
    try {
      await withAddressInTabBar(driver, async () => {
        try {
          await openPanel(driver);
          await driver.evaluate(`document.querySelector(${JSON.stringify(INPUT)})?.select()`);
          await typeText(driver, ADDRESS);
          await settleTypedText(driver, ADDRESS);
          await driver.press('Enter');
          await waitForAddress(driver);
        } finally {
          await closePanel(driver);
        }
      });
      passed = true;
    } finally {
      const reverting = revertAddressFields(driver);
      await (passed ? reverting : reverting.catch((error: unknown) => driver.note(`could not revert the address field: ${String(error)}`)));
    }
  },
};

export default scenario;
