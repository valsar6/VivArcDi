import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, SETTINGS_KEY, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';
import { Toolbars } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const WAVE = 'swell';
const CARD_NAME = 'Swell';

const scenario: Scenario = {
  name: 'applies a wave layout from the settings page',
  spec: '075',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const lists = await toolbars.read();
    const stored = await driver.storage<unknown>(SETTINGS_KEY);
    try {
      await pressSettingsShortcut(driver);
      const tab = await waitForSettingsTab(driver);
      await waitForSettingsContent(driver, tab);
      const clicked = await driver.evaluate<boolean>(`new Promise((resolve) => {
        const webview = document.querySelector(${JSON.stringify(`${driver.selector('tabWebview')}[tab_id="${tab.id}"]`)});
        const code = ${JSON.stringify(`(() => {
          const card = [...document.querySelectorAll('button')].find((button) => button.textContent.includes(${JSON.stringify(CARD_NAME)}));
          if (!card) return false;
          card.click();
          return true;
        })()`)};
        webview.executeScript({ code }, (results) => resolve(Boolean(results && results[0])));
      })`);
      if (!clicked) {
        throw new Error(`the settings page has no card named ${CARD_NAME} to click`);
      }
      await driver.waitFor(`document.body.getAttribute('data-vivarcdi-wave') === ${quoteForJavaScriptSource(WAVE)}`);
      const marker = await toolbars.marker();
      if (marker !== WAVE) {
        throw new Error(`the body marker is ${JSON.stringify(marker)}, not ${JSON.stringify(WAVE)}`);
      }
    } finally {
      await closeSettingsTabs(driver);
      await toolbars.restore(lists);
      await driver.evaluate(
        stored === undefined
          ? `chrome.storage.local.remove(${JSON.stringify(SETTINGS_KEY)})`
          : `chrome.storage.local.set({ [${JSON.stringify(SETTINGS_KEY)}]: ${JSON.stringify(stored)} })`,
      );
    }
  },
};

export default scenario;
