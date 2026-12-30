import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { leaveBar, waitStill } from './addressPopups.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';

const SHOWN = `[...document.querySelectorAll(${JSON.stringify(`${TAB_BAR_FIELD} button`)})]
  .filter((button) => button.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && button.getBoundingClientRect().width > 0)
  .map((button) => (button.getAttribute('aria-label') || button.getAttribute('title') || button.className) + ' @' + Math.round(button.getBoundingClientRect().x))`;

async function compare(driver: Driver): Promise<void> {
  await leaveBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  const rest = await driver.evaluate<string[]>(SHOWN);
  await driver.hover(TAB_BAR_FIELD);
  await waitStill(driver, TAB_BAR_FIELD);
  const hovered = await driver.evaluate<string[]>(SHOWN);
  driver.note(`at rest: ${rest.join(', ')}`);
  if (rest.length === 0 || hovered.join() !== rest.join()) {
    throw new Error(`the buttons of the field change under the pointer: ${rest.join(', ')} -> ${hovered.join(', ')}`);
  }
}

const scenario: Scenario = {
  name: 'the address field shows the same buttons under the pointer',
  spec: '096',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        await compare(driver);
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
