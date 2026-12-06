import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, SITE_BUTTON, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import { productDefect } from './productDefect.js';

const ENTRIES = 3;
const SITE_CONTROLS = `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`;

async function showsActions(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the compact bar was entered');
  const sized = await driver.evaluate<boolean>(`(document.querySelector(${JSON.stringify(SITE_CONTROLS)})?.getClientRects().length ?? 0) > 0`);
  if (!sized) {
    throw new Error('the site-controls button of the group has no size');
  }
}

async function enter(driver: Driver, entry: number): Promise<void> {
  try {
    await inPlacement(driver, 'compact', () => showsActions(driver));
  } catch (error) {
    throw productDefect(`entry ${entry} of ${ENTRIES}`, error instanceof Error ? error.message : String(error));
  }
}

const scenario: Scenario = {
  name: 'the compact bar shows the address actions on every entry',
  spec: '092',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (let entry = 1; entry <= ENTRIES; entry++) {
        await enter(driver, entry);
      }
    });
  },
};

export default scenario;
