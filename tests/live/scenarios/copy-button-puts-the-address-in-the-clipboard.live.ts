import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { activeUrl, COPY_BUTTON, GROUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';

const SENTINEL = 'vivarcdi-078-before-the-click';
const CLIPBOARD_WAIT_MS = 5000;
const POLL_MS = 100;

const readClipboard = (driver: Driver): Promise<string | null> =>
  driver.evaluate<string | null>(`navigator.clipboard.readText().catch(() => null)`);

const scenario: Scenario = {
  name: 'copy button puts the address in the clipboard',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await waitForButtons(driver, 'the copy button cannot be clicked');
      await driver.evaluate('document.activeElement?.blur?.()');
      const address = await activeUrl(driver);
      const saved = await readClipboard(driver);
      try {
        await driver.evaluate(`navigator.clipboard.writeText(${JSON.stringify(SENTINEL)}).then(() => true)`);
        await driver.click(`${TAB_BAR_FIELD} ${GROUP} ${COPY_BUTTON}`);
        const deadline = Date.now() + CLIPBOARD_WAIT_MS;
        let held = await readClipboard(driver);
        while (held !== address) {
          if (Date.now() > deadline) {
            throw new Error(`the clipboard holds ${JSON.stringify(held)}, expected the address ${JSON.stringify(address)}`);
          }
          await new Promise((resolve) => setTimeout(resolve, POLL_MS));
          held = await readClipboard(driver);
        }
      } finally {
        if (saved !== null) {
          await driver.evaluate(`navigator.clipboard.writeText(${JSON.stringify(saved)}).then(() => true)`).catch(() => undefined);
        }
      }
    });
  },
};

export default scenario;
