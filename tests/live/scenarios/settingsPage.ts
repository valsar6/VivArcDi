import type { Driver } from '../../../scripts/live/Driver.js';

export const SETTINGS_PATH = '/vivarcdi/settings/settings.html';
export const SETTINGS_KEY = 'vivarcdi.settings';
const TAB_WAIT_MS = 10_000;
const SHORTCUT_KEY = ',';

export interface PageTab {
  id: number;
  url: string;
}

/**
 * @param driver The lab driver.
 * @returns The tabs of the window with their ids and addresses.
 */
export async function openTabs(driver: Driver): Promise<PageTab[]> {
  return driver.evaluate<PageTab[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => ({ id: tab.id, url: tab.url || tab.pendingUrl || '' })))`);
}

/**
 * Presses the entry point of the settings page, Mod+Alt+, with Mod as Command on a Mac and Control elsewhere.
 *
 * @param driver The lab driver.
 */
export async function pressSettingsShortcut(driver: Driver): Promise<void> {
  const mac = await driver.evaluate<boolean>(`navigator.platform.startsWith('Mac')`);
  await driver.evaluate(`document.querySelector(${JSON.stringify(driver.selector('addressField'))})?.blur()`);
  await driver.press(SHORTCUT_KEY, [mac ? 'Meta' : 'Control', 'Alt']);
}

/**
 * Waits for a tab at the settings page.
 *
 * @param driver The lab driver.
 * @returns The tab.
 * @throws {Error} When no such tab appears, naming the tabs that are open.
 */
export async function waitForSettingsTab(driver: Driver): Promise<PageTab> {
  const deadline = Date.now() + TAB_WAIT_MS;
  for (;;) {
    const tabs = await openTabs(driver);
    const found = tabs.find((tab) => tab.url.endsWith(SETTINGS_PATH));
    if (found) {
      return found;
    }
    if (Date.now() >= deadline) {
      throw new Error(`no tab at ${SETTINGS_PATH} after the shortcut; the window has ${JSON.stringify(tabs.map((tab) => tab.url))}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

/**
 * Closes every tab at the settings page.
 *
 * @param driver The lab driver.
 */
export async function closeSettingsTabs(driver: Driver): Promise<void> {
  const tabs = (await openTabs(driver)).filter((tab) => tab.url.endsWith(SETTINGS_PATH));
  await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(tabs.map((tab) => tab.id))}).catch(() => undefined)`);
}

/**
 * Waits until a tab is loaded and has the given title.
 *
 * @param driver The lab driver.
 * @param id The tab id.
 * @param title The expected title.
 * @throws {Error} When the tab stays otherwise, naming what it is.
 */
export async function waitForTitle(driver: Driver, id: number, title: string): Promise<void> {
  const deadline = Date.now() + TAB_WAIT_MS;
  let found = { status: '', title: '', url: '' };
  do {
    found = await driver.evaluate<typeof found>(`chrome.tabs.get(${id}).then((tab) => ({ status: tab.status, title: tab.title, url: tab.url }))`);
    if (found.status === 'complete' && found.title === title) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  } while (Date.now() < deadline);
  throw new Error(`the settings page did not load as "${title}": ${JSON.stringify(found)}`);
}
