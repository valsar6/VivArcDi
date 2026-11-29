import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, HAS_BOOKMARK_POPUP, inPlacement, openBookmark, openSiteInfo, PLACEMENTS, settle } from './addressPopups.js';
import { column, openTabs, TOLERANCE } from './column.js';

const OFFSET = 60;
const AFTER_CLOSE_MS = 300;

const POPUPS: Array<[string, (driver: Driver) => Promise<void>]> = [
  ['site info', openSiteInfo],
  ['bookmark', openBookmark],
];

const scenario: Scenario = {
  name: 'tab list keeps its scroll after a popup closes',
  spec: '080',
  run: async (driver) => {
    await openTabs(driver);
    try {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          for (const [name, open] of POPUPS.filter(([popup]) => popup !== 'bookmark' || HAS_BOOKMARK_POPUP[placement])) {
            await inPlacement(driver, placement, async () => {
              const start = await driver.evaluate<number>(`(() => {
                const box = document.querySelector(${column(driver)});
                box.scrollTop = ${OFFSET};
                return box.scrollTop;
              })()`);
              if (Math.abs(start - OFFSET) > TOLERANCE) {
                return;
              }
              try {
                await open(driver);
                await settle(driver);
              } finally {
                await closePopup(driver);
              }
              await settle(driver);
              await new Promise((resolve) => setTimeout(resolve, AFTER_CLOSE_MS));
              const top = await driver.evaluate<number>(`document.querySelector(${column(driver)}).scrollTop`);
              if (Math.abs(top - OFFSET) > TOLERANCE) {
                throw new Error(`the tab list was at ${OFFSET} before the ${name} popup and is at ${top} after it closed`);
              }
            });
          }
        }
      });
    } finally {
      await driver.evaluate(`(async () => {
        const tabs = await chrome.tabs.query({ currentWindow: true, url: 'about:blank*' });
        await chrome.tabs.remove(tabs.map((tab) => tab.id));
        return true;
      })()`);
    }
  },
};

export default scenario;
