import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { DUPLICATE_MS } from '../../../src/modules/settingspage/SettingsKeys.js';
import { closeSettingsTabs, openTabs, SETTINGS_PATH, SETTINGS_SHORTCUT_KEY, settingsShortcutModifiers, waitForSettingsTab } from './settingsPage.js';

const PAGE_PATH = '/focused-web-page.html';
const PAGE = '<!doctype html><title>075</title><p>075</p>';
const LATE_TAB_WAIT_MS = DUPLICATE_MS + 1_000;

async function focusWebview(driver: Driver, id: number): Promise<void> {
  const webview = `${driver.selector('tabWebview')}[tab_id="${id}"]`;
  await driver.waitForElement(webview);
  const focused = await driver.evaluate<boolean>(`(() => {
    const view = document.querySelector(${quoteForJavaScriptSource(webview)});
    view.focus();
    return document.activeElement === view;
  })()`);
  if (!focused) {
    throw new Error('the webview of the web page did not take the focus, so the press would not come from the page');
  }
}

async function pressInFocusedPage(driver: Driver, id: number): Promise<void> {
  await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.status === 'complete' && tab.url.endsWith(${quoteForJavaScriptSource(PAGE_PATH)}))`);
  await focusWebview(driver, id);
  await driver.pressInTab(PAGE_PATH, SETTINGS_SHORTCUT_KEY, await settingsShortcutModifiers(driver));
  await waitForSettingsTab(driver);
  await new Promise((resolve) => setTimeout(resolve, LATE_TAB_WAIT_MS));
  const settings = (await openTabs(driver)).filter((tab) => tab.url.endsWith(SETTINGS_PATH));
  if (settings.length !== 1) {
    throw new Error(`one press opened ${settings.length} settings tabs`);
  }
}

const scenario: Scenario = {
  name: 'opens the settings page from a focused web page',
  spec: '075',
  run: async (driver) => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(PAGE);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}${PAGE_PATH}`;
    let id: number | undefined;
    try {
      id = await driver.evaluate<number>(`chrome.tabs.create({ url: ${quoteForJavaScriptSource(address)}, active: true }).then((tab) => tab.id)`);
      await pressInFocusedPage(driver, id);
    } finally {
      await closeSettingsTabs(driver);
      if (id !== undefined) {
        await driver.evaluate(`chrome.tabs.remove(${id}).catch(() => undefined)`);
      }
      server.closeAllConnections();
      server.close();
    }
  },
};

export default scenario;
