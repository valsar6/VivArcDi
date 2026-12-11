import { NO_POPUP_NOTICE } from '../../../src/modules/addressactions/popups/ExtensionSettingsPopupWindow.js';
import { POPUP_WAIT_MS } from '../../../src/modules/addressactions/popups/PopupGiveUp.js';
import { TOAST_ATTRIBUTE, VISIBLE_ATTRIBUTE } from '../../../src/core/dom/Toast.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, activeUrl, withAddressInTabBar } from './addressActions.js';
import { findFixture, resetFixture, withPinnedFixture } from './siteControls.js';

const EXTENSION_BUTTON = '[data-vivarcdi-address-action="extensionShortcut"]';
const EXTENSION_POPUP = 'div.extension-popup';
const FIXTURE_NAME = 'VivArcDi fixture extension';
const WAIT_MS = 3000;
const ACTION_URL = 'chrome://version/';
const NAVIGATE_WAIT_MS = 10_000;
const GIVE_UP_WAIT_MS = POPUP_WAIT_MS + WAIT_MS;
const GIVEN_UP_NOTICE = `[${TOAST_ATTRIBUTE}][${VISIBLE_ATTRIBUTE}]`;

const badgeText = (driver: Driver): Promise<string | null> =>
  driver.evaluate<string | null>(`new Promise((resolve) => vivaldi.extensionActionUtils.getToolbarExtensions((list) => {
    const found = list.find((extension) => extension.name === ${JSON.stringify(FIXTURE_NAME)});
    resolve(found === undefined ? null : found.badgeText);
  }))`);

const waitUntilGivenUp = async (driver: Driver): Promise<void> => {
  try {
    await driver.waitFor(
      `document.querySelector(${quoteForJavaScriptSource(GIVEN_UP_NOTICE)})?.textContent === ${JSON.stringify(NO_POPUP_NOTICE)}`,
      GIVE_UP_WAIT_MS,
    );
  } catch {
    throw new Error(`our popup window did not give up within ${GIVE_UP_WAIT_MS} ms of the first click, so a second click would close it`);
  }
};

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 078`.
 */
const scenario: Scenario = {
  name: 'extension shortcut opens the extension action',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await resetFixture(driver, await findFixture(driver));
      await withPinnedFixture(driver, async () => {
        await driver.evaluate(`new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => chrome.tabs.update(tab.id, { url: ${quoteForJavaScriptSource(ACTION_URL)} }, () => resolve(true))))`);
        const navigated = Date.now() + NAVIGATE_WAIT_MS;
        while ((await activeUrl(driver)) !== ACTION_URL) {
          if (Date.now() > navigated) {
            throw new Error(`the active tab did not reach ${ACTION_URL}`);
          }
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        const button = `${TAB_BAR_FIELD} ${GROUP} ${EXTENSION_BUTTON}`;
        try {
          await driver.waitForElement(button);
        } catch {
          throw new Error(
            'the address field of the tab bar has no extension shortcut; the lab needs the fixture extension (--extension tests/live/fixtures/extension) and the shortcut',
          );
        }
        await driver.click(button);
        try {
          await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(EXTENSION_POPUP)}) === null`, WAIT_MS);
        } catch {
          throw new Error('a popup opened at the first click, but the action had none');
        }
        let badge = await badgeText(driver);
        const deadline = Date.now() + WAIT_MS;
        while (badge !== '1') {
          if (Date.now() > deadline) {
            throw new Error(`the badge of the fixture extension is ${JSON.stringify(badge)} after the first click, expected "1"`);
          }
          await new Promise((resolve) => setTimeout(resolve, 100));
          badge = await badgeText(driver);
        }
        await waitUntilGivenUp(driver);
        await driver.click(button);
        try {
          await driver.waitForElement(EXTENSION_POPUP);
        } catch {
          throw new Error('the extension popup did not open at the second click');
        } finally {
          await driver.press('Escape').catch(() => undefined);
        }
      });
    });
  },
};

export default scenario;
