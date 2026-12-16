import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { openPanel } from './addressEdit.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';
import { hoverNarrowBar, inPlacement, PLACEMENTS, waitStill } from './addressPopups.js';
import { pressInfoIconThenFocusPage } from './pageFocus.js';
import { afterOpen, closeWindow } from './popupWindows.js';

const POPUP_WAIT_MS = 3000;
const STAY_MS = 400;
const OURS = '[data-vivarcdi-popup="site"]';

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function expectStaying(driver: Driver): Promise<void> {
  const popup = quoteForJavaScriptSource(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup})`, POPUP_WAIT_MS);
  await pause(STAY_MS);
  const state = await driver.evaluate<{ native: boolean; ours: boolean }>(`({
    native: document.querySelector(${popup}) !== null,
    ours: document.querySelector(${quoteForJavaScriptSource(OURS)}) !== null,
  })`);
  if (!state.native || !state.ours) {
    throw new Error(`the site info popup did not stay after the page took the focus while it opened (native=${state.native}, ours=${state.ours})`);
  }
}

async function pressAndKeep(driver: Driver): Promise<void> {
  await startEscapeTrace(driver, driver.selector('siteInfoPopup'));
  try {
    await pressInfoIconThenFocusPage(driver);
    await expectStaying(driver);
  } catch (error) {
    const trace = await stopEscapeTrace(driver);
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}; trace=[${trace}]`, { cause: error });
  }
  await stopEscapeTrace(driver);
}

async function checkPlacement(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site info cannot be opened');
  await hoverNarrowBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  await openPanel(driver);
  await pressAndKeep(driver);
  await afterOpen(driver);
  await closeWindow(driver, 'site');
}

const scenario: Scenario = {
  name: 'address edit popup keeps the site info popup when the page takes the focus while it opens',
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
