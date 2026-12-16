import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { openPanel } from './addressEdit.js';
import { hoverNarrowBar, inPlacement, PLACEMENTS, waitStill } from './addressPopups.js';
import { focusPage, releasePage } from './pageFocus.js';
import { afterOpen, leftovers } from './popupWindows.js';
import { clickInfoIcon } from './siteInfo.js';

const GONE_WAIT_MS = 1200;
const STAY_GONE_MS = 400;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function checkPlacement(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site info cannot be opened');
  await hoverNarrowBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  await openPanel(driver);
  await clickInfoIcon(driver);
  await afterOpen(driver);
  await focusPage(driver);
  try {
    await expectClosed(driver);
  } finally {
    await releasePage(driver);
  }
}

async function expectClosed(driver: Driver): Promise<void> {
  const popup = quoteForJavaScriptSource(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup}) === null`, GONE_WAIT_MS);
  await pause(STAY_GONE_MS);
  const back = await driver.evaluate<boolean>(`document.querySelector(${popup}) !== null`);
  if (back) {
    throw new Error('the site info popup came back after the page took the focus');
  }
  const left = await leftovers(driver);
  if (left.length > 0) {
    throw new Error(`the page took the focus and the popup window left ${left.join(', ')}`);
  }
}

const scenario: Scenario = {
  name: 'address edit popup closes the site info popup when the page takes the focus once it is open',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => checkPlacement(driver));
      }
    });
  },
};

export default scenario;
