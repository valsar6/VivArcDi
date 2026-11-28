import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, SITE_BUTTON, SITE_INFO_POPUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';

const POPUP_WAIT_MS = 3000;
const NATIVE_BUTTON = `${TAB_BAR_FIELD} .SiteInfoButton button`;

const scenario: Scenario = {
  name: 'site controls opens the site info popup',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await waitForButtons(driver, 'the site controls button cannot be clicked');
      try {
        await driver.click(`${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`);
        try {
          await driver.waitFor(`document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`)})`, POPUP_WAIT_MS);
        } catch {
          const expanded = await driver.evaluate<string | null>(`document.querySelector(${JSON.stringify(NATIVE_BUTTON)})?.getAttribute('aria-expanded') ?? null`);
          throw new Error(`the site info popup did not open after a click on the site controls button; aria-expanded of the native button is ${JSON.stringify(expanded)}`);
        }
        const text = await driver.evaluate<string>(`document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`)}).textContent.trim()`);
        if (text === '') {
          throw new Error('the site info popup opened with no text');
        }
      } finally {
        await driver.press('Escape').catch(() => undefined);
        await driver.waitFor(`!document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`)})`, POPUP_WAIT_MS).catch(() => undefined);
      }
    });
  },
};

export default scenario;
