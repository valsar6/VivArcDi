import type { Driver } from '../../../scripts/live/Driver.js';
import { Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

export const GROUP = '[data-vivarcdi-address-actions]';
export const COPY_BUTTON = '[data-vivarcdi-address-action="copyLink"]';
export const SITE_BUTTON = '[data-vivarcdi-address-action="siteControls"]';
export const TAB_BAR_FIELD = '.toolbar-tabbar-before [data-name="AddressField"]';
export const ADDRESS_URL = 'file:///';
export const SITE_INFO_POPUP = '.SiteInfo.button-popup';

export const ADDRESS_IN_TAB_BAR: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'AddressField', 'Spacer'],
  after: ['NewTab'],
};

const START_PAGE = 'chrome://vivaldi-webui/startpage';
const BUTTONS_WAIT_MS = 3000;
const POLL_MS = 100;
const NAVIGATE_WAIT_MS = 10_000;

const ACTIVE_URL = `new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab.url || tab.pendingUrl || '')))`;

/**
 * @param driver The lab driver.
 * @returns The address of the active tab.
 */
export async function activeUrl(driver: Driver): Promise<string> {
  return driver.evaluate<string>(ACTIVE_URL);
}

/**
 * @param driver The lab driver.
 * @param url The address to load in the active tab.
 * @throws {Error} When the tab does not reach it in time.
 */
export async function navigate(driver: Driver, url: string): Promise<void> {
  await driver.evaluate(`(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.tabs.update(tab.id, { url: ${JSON.stringify(url)} });
    return true;
  })()`);
  const deadline = Date.now() + NAVIGATE_WAIT_MS;
  while ((await activeUrl(driver)) !== url) {
    if (Date.now() > deadline) {
      throw new Error(`the active tab did not reach ${url}`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/**
 * Puts the address field in the tab bar and a page with an address in the active tab, runs the check, then
 * puts the toolbar lists and the tab back.
 *
 * @param driver The lab driver.
 * @param check What to look at; it receives the toolbars helper.
 */
export async function withAddressInTabBar(driver: Driver, check: (toolbars: Toolbars) => Promise<void>): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  const original = await toolbars.read();
  const startUrl = (await activeUrl(driver)) || START_PAGE;
  try {
    await toolbars.write(ADDRESS_IN_TAB_BAR);
    await driver.waitForElement(TAB_BAR_FIELD);
    await navigate(driver, ADDRESS_URL);
    await check(toolbars);
  } finally {
    await navigate(driver, startUrl).catch(() => undefined);
    await toolbars.restore(original);
  }
}

/**
 * @param driver The lab driver.
 * @param css Selector below the address field of the tab bar.
 * @returns How many elements match.
 */
export async function countInField(driver: Driver, css: string): Promise<number> {
  return driver.evaluate<number>(`document.querySelectorAll(${JSON.stringify(`${TAB_BAR_FIELD} ${css}`)}).length`);
}

/**
 * Waits for the copy-link and site-controls buttons in the address field of the tab bar.
 *
 * @param driver The lab driver.
 * @param what What the scenario was about to do, for the message.
 * @throws {Error} When the buttons are not drawn.
 */
export async function waitForButtons(driver: Driver, what: string): Promise<void> {
  const both = [COPY_BUTTON, SITE_BUTTON].map((css) => `document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${GROUP} ${css}`)})`).join(' && ');
  try {
    await driver.waitFor(both, BUTTONS_WAIT_MS);
  } catch {
    throw new Error(`${what}: the address field of the tab bar has no copy-link and site-controls buttons`);
  }
}
