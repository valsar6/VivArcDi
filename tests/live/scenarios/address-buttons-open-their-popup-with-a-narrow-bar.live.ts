import { POPUP_WAIT_MS as GIVE_UP_MS } from '../../../src/modules/addressactions/popups/PopupGiveUp.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, SITE_BUTTON, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { SETTLE_MS } from './column.js';
import { barWidth, dragBarTo } from './compactBar.js';
import { CONTROLS_PANEL, withPinnedFixture } from './siteControls.js';

const WIDTHS = [243, 330];
const WIDTH_TOLERANCE = 4;
const EXTENSION_BUTTON = '[data-vivarcdi-address-action="extensionShortcut"]';
const EXTENSION_POPUP = 'div.extension-popup';
const POPUP_WAIT_MS = 3000;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function leaveFocus(driver: Driver): Promise<void> {
  await driver.evaluate('document.activeElement && document.activeElement.blur && document.activeElement.blur()');
}

async function closePopups(driver: Driver): Promise<void> {
  await driver.press('Escape').catch(() => undefined);
  const open = [CONTROLS_PANEL, EXTENSION_POPUP].map(quoteForJavaScriptSource).join(', ');
  await driver.waitFor(`[${open}].every((css) => !document.querySelector(css))`, POPUP_WAIT_MS).catch(() => undefined);
  await pause(SETTLE_MS / 3);
}

async function checkSiteControls(driver: Driver, width: number): Promise<void> {
  await leaveFocus(driver);
  await driver.click(`${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`);
  try {
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)})`, POPUP_WAIT_MS);
  } catch {
    throw new Error(`with a bar ${width} px wide the site controls panel did not open after a mouse click on the site controls button`);
  } finally {
    await closePopups(driver);
  }
}

async function checkExtensionShortcut(driver: Driver, width: number): Promise<void> {
  const button = `${TAB_BAR_FIELD} ${GROUP} ${EXTENSION_BUTTON}`;
  const popup = `document.querySelector(${JSON.stringify(EXTENSION_POPUP)})`;
  await leaveFocus(driver);
  await driver.click(button);
  try {
    await driver.waitFor(popup, POPUP_WAIT_MS);
  } catch {
    await pause(GIVE_UP_MS + SETTLE_MS);
    await leaveFocus(driver);
    await driver.click(button);
    try {
      await driver.waitFor(popup, POPUP_WAIT_MS);
    } catch {
      throw new Error(`with a bar ${width} px wide the extension popup did not open after two mouse clicks on the extension shortcut`);
    }
  } finally {
    await closePopups(driver);
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 078`.
 */
const scenario: Scenario = {
  name: 'address buttons open their popup with a narrow bar',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        await waitForButtons(driver, 'the site controls button cannot be clicked');
        const button = `${TAB_BAR_FIELD} ${GROUP} ${EXTENSION_BUTTON}`;
        try {
          await driver.waitForElement(button);
        } catch {
          throw new Error(
            'the address field of the tab bar has no extension shortcut; the lab needs the fixture extension (--extension tests/live/fixtures/extension) and the shortcut',
          );
        }
        const original = await barWidth(driver);
        try {
          for (const width of WIDTHS) {
            const got = await dragBarTo(driver, width);
            if (Math.abs(got - width) > WIDTH_TOLERANCE) {
              throw new Error(`dragging the bar to ${width} px left it ${Math.round(got)} px wide`);
            }
            await checkSiteControls(driver, width);
            await checkExtensionShortcut(driver, width);
          }
        } finally {
          await dragBarTo(driver, Math.round(original)).catch(() => 0);
        }
      });
    });
  },
};

export default scenario;
