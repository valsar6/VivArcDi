import type { Driver } from '../../../scripts/live/Driver.js';
import { START_PAGE } from '../../../scripts/live/FreshTab.js';
import { BLANK_PAGE } from './fixturePages.js';
import { Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

export const GROUP = '[data-vivarcdi-address-actions]';
export const COPY_BUTTON = '[data-vivarcdi-address-action="copyLink"]';
export const SITE_BUTTON = '[data-vivarcdi-address-action="siteControls"]';
export const TRANSLATE_BUTTON = '[data-vivarcdi-address-action="translate"]';
export const TAB_BAR_FIELD = '.toolbar-tabbar-before [data-name="AddressField"]';
const TOOLBAR_BEFORE = '.toolbar-tabbar-before';
const ADDRESS_FIELD_NAME = '[data-name="AddressField"]';
export const ADDRESS_URL = BLANK_PAGE;
export const SITE_INFO_POPUP = '.SiteInfo.button-popup';

export const ADDRESS_IN_TAB_BAR: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'AddressField', 'Spacer'],
  after: ['NewTab'],
};

export { START_PAGE };
const VIVALDI_NEW_TAB = 'chrome://newtab';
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

const ACTIVE_NEW_TAB = `new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(Boolean(tab) && String(tab.url || tab.pendingUrl || '').startsWith(${JSON.stringify(VIVALDI_NEW_TAB)}))))`;

async function replaceActiveTab(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const [old] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.tabs.create({ active: true });
    if (old) {
      await chrome.tabs.remove(old.id);
    }
    return true;
  })()`);
}

/**
 * Puts the address field in the tab bar and a page with an address in the active tab, runs the check, then
 * puts the toolbar lists and the tab back. Vivaldi resets a New Tab tab back to its start page when the tab
 * bar moves back to the left, so when the active tab is one the check runs in a fresh tab and a New Tab
 * takes its place afterwards.
 *
 * @param driver The lab driver.
 * @param check What to look at; it receives the toolbars helper.
 */
export async function withAddressInTabBar(driver: Driver, check: (toolbars: Toolbars) => Promise<void>): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  const original = await toolbars.read();
  const startUrl = (await activeUrl(driver)) || START_PAGE;
  const newTab = startUrl.startsWith(VIVALDI_NEW_TAB);
  try {
    await toolbars.write(ADDRESS_IN_TAB_BAR);
    await driver.waitForElement(TAB_BAR_FIELD);
    if (newTab) {
      await replaceActiveTab(driver);
    }
    await navigate(driver, ADDRESS_URL);
    await check(toolbars);
  } finally {
    if (newTab) {
      await replaceActiveTab(driver).then(() => driver.waitFor(ACTIVE_NEW_TAB, NAVIGATE_WAIT_MS)).catch(() => undefined);
    } else {
      await navigate(driver, startUrl).catch(() => undefined);
    }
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

interface ButtonsDom {
  groups: number;
  copyLinks: number;
  siteControls: number;
  toolbarBefore: number;
  addressField: number;
  browser: number;
  activeElement: string;
  inner: string;
  outer: string;
}

function readButtonsDom(driver: Driver): Promise<ButtonsDom> {
  const browser = JSON.stringify(driver.selector('browser'));
  return driver.evaluate<ButtonsDom>(`(() => {
    const count = (css) => document.querySelectorAll(css).length;
    const active = document.activeElement;
    return {
      groups: count(${JSON.stringify(GROUP)}),
      copyLinks: count(${JSON.stringify(COPY_BUTTON)}),
      siteControls: count(${JSON.stringify(SITE_BUTTON)}),
      toolbarBefore: count(${JSON.stringify(TOOLBAR_BEFORE)}),
      addressField: count(${JSON.stringify(ADDRESS_FIELD_NAME)}),
      browser: count(${browser}),
      activeElement: active === null ? 'none' : active.tagName.toLowerCase() + (active.id ? '#' + active.id : '') + [...active.classList].map((name) => '.' + name).join(''),
      inner: innerWidth + 'x' + innerHeight,
      outer: outerWidth + 'x' + outerHeight,
    };
  })()`);
}

function describeButtonsDom(facts: ButtonsDom): string {
  return [
    `groups=${facts.groups}`,
    `copyLinks=${facts.copyLinks}`,
    `siteControls=${facts.siteControls}`,
    `toolbarBefore=${facts.toolbarBefore}`,
    `addressField=${facts.addressField}`,
    `browser=${facts.browser}`,
    `activeElement=${facts.activeElement}`,
    `inner=${facts.inner}`,
    `outer=${facts.outer}`,
  ].join(', ');
}

/**
 * Waits for the copy-link and site-controls buttons in the address field of the tab bar.
 *
 * @param driver The lab driver.
 * @param what What the scenario was about to do, for the message.
 * @throws {Error} When the buttons are not drawn; the message carries the state of the DOM at the timeout.
 */
export async function waitForButtons(driver: Driver, what: string): Promise<void> {
  const both = [COPY_BUTTON, SITE_BUTTON].map((css) => `document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${GROUP} ${css}`)})`).join(' && ');
  try {
    await driver.waitFor(both, BUTTONS_WAIT_MS);
  } catch {
    const facts = await readButtonsDom(driver).then(describeButtonsDom, () => 'unreadable');
    throw new Error(`${what}: the address field of the tab bar has no copy-link and site-controls buttons; DOM at timeout: ${facts}`);
  }
}

function parsed(text: string): string | null {
  try {
    return new URL(text).href;
  } catch {
    return null;
  }
}

/**
 * @param value What an address field reads.
 * @param url The address of the active tab.
 * @returns Whether the field shows that address as Vivaldi does: empty on the start page, else the same URL
 * once parsed, `file://` for `file:///` included.
 */
export function addressFieldShows(value: string, url: string): boolean {
  if (value === '') {
    return url === START_PAGE;
  }
  const shown = parsed(value);
  return shown !== null && shown === parsed(url);
}

interface FieldReading {
  url: string;
  values: string[];
}

function readFields(driver: Driver): Promise<FieldReading> {
  return driver.evaluate<FieldReading>(`${ACTIVE_URL}.then((url) => ({ url,
    values: [...document.querySelectorAll(${JSON.stringify(driver.selector('addressField'))})].map((input) => input.value) }))`);
}

/**
 * @param driver The lab driver.
 * @returns What each address field reads when it is not the address of the active tab.
 */
export async function staleAddresses(driver: Driver): Promise<string[]> {
  const { url, values } = await readFields(driver);
  return values.filter((value) => !addressFieldShows(value, url));
}

/**
 * Puts the address fields back on the address of the active tab. Vivaldi can keep a submitted address in its
 * field after the tab is sent elsewhere by the tabs API, and a later click in the field would load it again:
 * Escape in a field that reads another address reverts it, then the focus leaves the field.
 *
 * @param driver The lab driver.
 * @throws {Error} When a field still reads another address than the tab.
 */
export async function revertAddressFields(driver: Driver): Promise<void> {
  const css = driver.selector('addressField');
  const fields = (await readFields(driver)).values.length;
  for (let tried = 0; tried < fields; tried++) {
    const { url, values } = await readFields(driver);
    const stale = values.findIndex((value) => !addressFieldShows(value, url));
    if (stale === -1) {
      return;
    }
    await driver.evaluate(`document.querySelectorAll(${JSON.stringify(css)})[${stale}]?.focus()`);
    await driver.press('Escape');
    await driver.evaluate('document.activeElement?.blur()');
  }
  const stale = await staleAddresses(driver);
  if (stale.length > 0) {
    throw new Error(`the address field reads ${JSON.stringify(stale)} while the tab is at ${await activeUrl(driver)}`);
  }
}
