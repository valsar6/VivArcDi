import type { Driver, Modifier } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const SETTINGS_PATH = '/vivarcdi/settings/settings.html';
export const SETTINGS_KEY = 'vivarcdi.settings';
const TAB_WAIT_MS = 10_000;
export const SETTINGS_SHORTCUT_KEY = ',';

const isSettings = ({ url }: PageTab): boolean => url.replace(/#.*$/, '').endsWith(SETTINGS_PATH);

export interface PageTab {
  id: number;
  url: string;
}

interface SettingsContent {
  readyState: string;
  navChildren: number;
  mainButtons: number;
}

const NO_CONTENT: SettingsContent = { readyState: '', navChildren: 0, mainButtons: 0 };
const CONTENT_CODE = `(() => ({
  readyState: document.readyState,
  navChildren: document.getElementById('settings-nav')?.childElementCount ?? 0,
  mainButtons: document.querySelectorAll('#settings-main button').length,
}))()`;

function pageExpression(webview: string, code: string, missing: unknown): string {
  return `new Promise((resolve, reject) => {
    const view = document.querySelector(${JSON.stringify(webview)});
    if (!view) {
      resolve(${JSON.stringify(missing)});
      return;
    }
    let settled = false;
    const finish = (results) => {
      if (settled) return;
      settled = true;
      resolve(results && results[0] ? results[0] : ${JSON.stringify(missing)});
    };
    try {
      const pending = view.executeScript({ code: ${JSON.stringify(code)} }, finish);
      if (pending && typeof pending.then === 'function') {
        pending.then(finish, reject);
      }
    } catch (error) {
      reject(error);
    }
  })`;
}

/**
 * @param driver The lab driver.
 * @returns The tabs of the window with their ids and addresses.
 */
export async function openTabs(driver: Driver): Promise<PageTab[]> {
  return driver.evaluate<PageTab[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => ({ id: tab.id, url: tab.url || tab.pendingUrl || '' })))`);
}

/**
 * @param driver The lab driver.
 * @returns The modifiers of the settings shortcut, Mod+Alt with Mod as Command on a Mac and Control elsewhere.
 */
export async function settingsShortcutModifiers(driver: Driver): Promise<Modifier[]> {
  const mac = await driver.evaluate<boolean>(`navigator.platform.startsWith('Mac')`);
  return [mac ? 'Meta' : 'Control', 'Alt'];
}

/**
 * Presses the entry point of the settings page, Mod+Alt+, with the focus on the address field, so that
 * the press reaches the interface.
 *
 * @param driver The lab driver.
 */
export async function pressSettingsShortcut(driver: Driver): Promise<void> {
  const modifiers = await settingsShortcutModifiers(driver);
  await driver.evaluate(`document.querySelector(${JSON.stringify(driver.selector('addressField'))})?.focus()`);
  await driver.press(SETTINGS_SHORTCUT_KEY, modifiers);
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
    const found = tabs.find(isSettings);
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
  const tabs = (await openTabs(driver)).filter(isSettings);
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

/**
 * Waits until the settings page inside a tab has drawn its content: the document is complete and its
 * navigation or main area holds at least one element.
 *
 * @param driver The lab driver.
 * @param tab The tab at the settings page.
 * @throws {Error} When the page stays otherwise, naming what it found.
 */
export async function waitForSettingsContent(driver: Driver, tab: PageTab): Promise<void> {
  const webview = `${driver.selector('tabWebview')}[tab_id="${tab.id}"]`;
  await driver.waitForElement(webview);
  const deadline = Date.now() + TAB_WAIT_MS;
  for (;;) {
    const found = (await driver.evaluate<SettingsContent | null>(pageExpression(webview, CONTENT_CODE, NO_CONTENT))) ?? NO_CONTENT;
    if (found.readyState === 'complete' && (found.navChildren > 0 || found.mainButtons > 0)) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`the settings page in tab ${tab.id} did not render its content: ${JSON.stringify(found)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

/**
 * Opens the tab of the page that holds a section, by the address of the section.
 *
 * @param driver The lab driver.
 * @param section The id of the section.
 * @throws {Error} When the section does not show in time.
 */
export async function openSettingsSection(driver: Driver, section: string): Promise<void> {
  const id = quoteForJavaScriptSource(section);
  const shown = await driver.evaluateInTab<boolean>(SETTINGS_PATH, `(async () => {
    location.hash = ${id};
    for (const end = Date.now() + ${TAB_WAIT_MS}; Date.now() < end; await new Promise((resolve) => setTimeout(resolve, 50))) {
      if (document.getElementById(${id})?.closest('[role="tabpanel"]')?.hidden === false) return true;
    }
    return false;
  })()`);
  if (!shown) {
    throw new Error(`the settings page does not show the section ${section} at its address`);
  }
}

/**
 * Runs code in the settings page of a tab.
 *
 * @param driver The lab driver.
 * @param tab The tab at the settings page.
 * @param code An expression with a serializable value.
 * @returns The value, or null when the page gives none.
 */
export async function readSettingsPage<T>(driver: Driver, tab: PageTab, code: string): Promise<T | null> {
  return driver.evaluate<T | null>(pageExpression(`${driver.selector('tabWebview')}[tab_id="${tab.id}"]`, code, null));
}
