import type { Driver } from '../../../scripts/live/Driver.js';
import { LIBRARY_FOOTER_ATTRIBUTE } from '../../../src/modules/singlecolumn/LibraryButton.js';
import { NEW_TAB_ROW_ATTRIBUTE } from '../../../src/shared/newtab/NewTabRow.js';
import { leaveBar, settle } from './addressPopups.js';
import { getPref, NARROW_PREF, setPref } from './compactBar.js';
import { atPosition } from './popupWindows.js';
import { OUTSIDE_WORKSPACES } from './seededWorkspace.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const NARROW = '#tabs-tabbar-container.narrow';
export const HEADER = '[data-vivarcdi-space-header]';
export const NEW_TAB_ROW = `[${NEW_TAB_ROW_ATTRIBUTE}]`;
const FOOTER_BUTTON = `[${LIBRARY_FOOTER_ATTRIBUTE}] button`;
const CENTRE_TOLERANCE = 2;
const WIDE_BAR = 100;
const HEADER_WAIT_MS = 3000;
const POLL_MS = 100;
const WORKSPACE = 'Lab One';
const OUTSIDE_NAME = 'Tabs';

export const ACTIVE_WORKSPACE = `(async () => {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  const id = JSON.parse(active?.vivExtData || '{}').workspaceId;
  if (id === undefined || id === null) return null;
  const list = await new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve(result.value ?? result ?? [])));
  return list.find((entry) => String(entry.id) === String(id))?.name ?? null;
})()`;

const headerShows = (name: string): string => `document.querySelector(${JSON.stringify(HEADER)})?.textContent.includes(${JSON.stringify(name)})`;

export async function selectWorkspace(driver: Driver, name: string | null): Promise<void> {
  const popup = driver.selector('workspacePopup');
  await driver.click(name === null ? driver.selector('workspaceMenuButton') : driver.selector('workspaceButton'));
  await driver.waitForElement(popup);
  if (name === null) {
    await driver.click(`${popup} ${OUTSIDE_WORKSPACES}`);
  } else {
    await driver.click(driver.selector('workspaceRow'), name);
  }
  await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(popup)})`, 1500).catch(() => undefined);
  const shown = name ?? OUTSIDE_NAME;
  try {
    await driver.waitFor(headerShows(shown), HEADER_WAIT_MS);
  } catch {
    driver.note(`the header did not show "${shown}": the workspace is chosen once more`);
    await driver.click(name === null ? driver.selector('workspaceMenuButton') : driver.selector('workspaceButton'));
    await driver.waitForElement(popup);
    await (name === null ? driver.click(`${popup} ${OUTSIDE_WORKSPACES}`) : driver.click(driver.selector('workspaceRow'), name));
    try {
      await driver.waitFor(headerShows(shown));
    } catch (error) {
      const header = await driver.evaluate<string>(`JSON.stringify({ text: document.querySelector(${JSON.stringify(HEADER)})?.textContent ?? null, title: document.querySelector(${JSON.stringify(HEADER)})?.title ?? null })`);
      const active = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
      throw new Error(`the header does not show "${shown}": header ${header}, active workspace ${String(active)}`, { cause: error });
    }
  }
}

export interface HeaderReading {
  shown: string[];
  icon: boolean;
  chevron: boolean;
  turned: boolean;
  collapsed: boolean;
  offset: number | null;
}

export interface NewTabReading {
  icon: boolean;
  label: boolean;
  offset: number | null;
}

export interface FooterReading {
  icon: boolean;
  text: string;
}

export interface BarReading {
  narrow: boolean;
  width: number;
}

const VISIBLE = `(element) => {
  if (!element) return false;
  const { width, height } = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  return width > 0 && height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
}`;

const HEADER_READING = `(() => {
  const visible = ${VISIBLE};
  const header = document.querySelector(${JSON.stringify(HEADER)});
  const after = getComputedStyle(header, '::after');
  const chevron = after.content !== 'none' && after.content !== 'normal' && parseFloat(after.width) > 0;
  const icon = header.querySelector('.vivarcdi-space-icon');
  const shown = ['arrow', 'name', 'add'].filter((part) => visible(header.querySelector('.vivarcdi-space-' + part)));
  let offset = null;
  if (icon && chevron) {
    const box = header.getBoundingClientRect();
    const mark = icon.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(header).columnGap) || 0;
    offset = (mark.left + mark.right + gap + parseFloat(after.width)) / 2 - (box.left + box.right) / 2;
  }
  return {
    shown,
    icon: visible(icon),
    chevron,
    turned: after.transform !== 'none' && after.transform !== 'matrix(1, 0, 0, 1, 0, 0)',
    collapsed: header.hasAttribute('data-vivarcdi-collapsed'),
    offset,
  };
})()`;

const NEW_TAB_READING = `(() => {
  const visible = ${VISIBLE};
  const row = document.querySelector(${JSON.stringify(NEW_TAB_ROW)});
  const icon = row.querySelector('.vivarcdi-new-tab-icon');
  const label = [...row.children].filter((child) => child !== icon && visible(child) && parseFloat(getComputedStyle(child).fontSize) > 0);
  const box = row.getBoundingClientRect();
  const mark = icon.getBoundingClientRect();
  return { icon: visible(icon), label: label.length > 0, offset: (mark.left + mark.right) / 2 - (box.left + box.right) / 2 };
})()`;

const FOOTER_READING = `(() => {
  const visible = ${VISIBLE};
  const button = document.querySelector(${JSON.stringify(FOOTER_BUTTON)});
  return { icon: visible(button.querySelector('svg')), text: button.textContent.trim() };
})()`;

const BAR_READING = (driver: Driver): string => `(() => {
  const bar = document.querySelector(${JSON.stringify(driver.selector('tabBar'))});
  return { narrow: bar.classList.contains('narrow'), width: bar.getBoundingClientRect().width };
})()`;

/**
 * The lab Vivaldi with "Expand Tab Bar on hover" on, so that the tab bar is at its narrow width, and what the
 * three rows of the sidebar show there.
 */
export class NarrowBar {
  #driver: Driver;

  /**
   * @param driver The lab driver.
   */
  constructor(driver: Driver) {
    this.#driver = driver;
  }

  /**
   * Puts the tab bar at the left, turns "Expand Tab Bar on hover" on, shows the space of a workspace with an
   * icon, runs the body with the pointer off the bar, then puts the preferences and the workspace back.
   *
   * @param driver The lab driver.
   * @param body What the scenario checks while the bar is narrow.
   */
  public static async run(driver: Driver, body: (bar: NarrowBar) => Promise<void>): Promise<void> {
    await atPosition(driver, 'left', async () => {
      const original = await getPref<boolean>(driver, NARROW_PREF);
      const bar = new NarrowBar(driver);
      const previous = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
      try {
        if (previous !== WORKSPACE) {
          await selectWorkspace(driver, WORKSPACE);
        }
        await driver.waitFor(headerShows(WORKSPACE));
        await setPref(driver, NARROW_PREF, true);
        await bar.waitNarrow();
        await body(bar);
      } finally {
        await setPref(driver, NARROW_PREF, original);
        await leaveBar(driver).catch(() => undefined);
        if (previous !== WORKSPACE) {
          await selectWorkspace(driver, previous).catch((error: unknown) => driver.note(`could not put the workspace back: ${String(error)}`));
        }
      }
    });
  }

  /**
   * Moves the pointer off the bar and waits until the bar is narrow and its rows have settled.
   */
  public async waitNarrow(): Promise<void> {
    await leaveBar(this.#driver);
    await this.#driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(NARROW)}) !== null`).catch(async (error: unknown) => {
      throw new Error(`the bar did not become narrow: ${JSON.stringify(await this.bar())}`, { cause: error });
    });
    await this.#driver.waitForElement(HEADER);
    await this.#driver.waitForElement(NEW_TAB_ROW);
    await this.#driver.waitForElement(FOOTER_BUTTON);
    await settle(this.#driver);
  }

  /**
   * Waits until the bar is no longer narrow, whatever made it widen.
   */
  public async waitWide(): Promise<void> {
    await this.#driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(NARROW)}) === null && document.querySelector(${quoteForJavaScriptSource(this.#driver.selector('tabBar'))}).getBoundingClientRect().width > ${WIDE_BAR}`);
    await settle(this.#driver);
  }

  /**
   * @returns Whether Vivaldi marks the bar narrow and how wide it is.
   */
  public async bar(): Promise<BarReading> {
    return this.#driver.evaluate<BarReading>(BAR_READING(this.#driver));
  }

  /**
   * @returns What the space header shows.
   */
  public async header(): Promise<HeaderReading> {
    return this.#driver.evaluate<HeaderReading>(HEADER_READING);
  }

  /**
   * @returns What the New Tab row shows.
   */
  public async newTab(): Promise<NewTabReading> {
    return this.#driver.evaluate<NewTabReading>(NEW_TAB_READING);
  }

  /**
   * @returns What the footer button shows.
   */
  public async footer(): Promise<FooterReading> {
    return this.#driver.evaluate<FooterReading>(FOOTER_READING);
  }

  /**
   * Waits until a reading of the space header satisfies a condition.
   *
   * @param done The condition.
   * @throws {Error} With the last reading when the condition does not hold within three seconds.
   */
  public async waitHeader(done: (header: HeaderReading) => boolean): Promise<void> {
    const deadline = Date.now() + HEADER_WAIT_MS;
    let header = await this.header();
    while (!done(header) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      header = await this.header();
    }
    if (!done(header)) {
      throw new Error(`the space header did not reach the wanted state: ${JSON.stringify(header)}`);
    }
  }

  /**
   * @returns What keeps the space header from being the compact button: the parts it still shows, a missing icon
   *   or chevron, and a group that is not centered.
   */
  public async headerProblems(): Promise<string[]> {
    const header = await this.header();
    return [
      ...(header.shown.length > 0 ? [`the space header still shows ${JSON.stringify(header.shown)}`] : []),
      ...(header.icon ? [] : ['the space header shows no icon']),
      ...(header.chevron ? [] : ['the space header draws no chevron']),
      ...(header.offset !== null && Math.abs(header.offset) > CENTRE_TOLERANCE ? [`the icon and chevron are ${header.offset.toFixed(1)} px off the centre of the header`] : []),
    ];
  }

  /**
   * @returns What keeps the New Tab row from showing only a centered plus.
   */
  public async newTabProblems(): Promise<string[]> {
    const row = await this.newTab();
    return [
      ...(row.label ? ['the New Tab row still shows its label'] : []),
      ...(row.icon ? [] : ['the New Tab row shows no plus']),
      ...(Math.abs(row.offset ?? 0) > CENTRE_TOLERANCE ? [`the plus is ${row.offset?.toFixed(1)} px off the centre of the row`] : []),
    ];
  }

  /**
   * @returns What keeps the footer button from showing its icon without a label.
   */
  public async footerProblems(): Promise<string[]> {
    const footer = await this.footer();
    return [...(footer.icon ? [] : ['the footer button shows no icon']), ...(footer.text === '' ? [] : [`the footer button shows the text ${JSON.stringify(footer.text)}`])];
  }

  /**
   * Fails unless the three rows are in their compact form.
   */
  public async expectCompact(): Promise<void> {
    const reading = await this.bar();
    const problems = [
      ...(reading.narrow ? [] : [`the tab bar is ${Math.round(reading.width)} px wide and not marked narrow`]),
      ...(await this.headerProblems()),
      ...(await this.newTabProblems()),
      ...(await this.footerProblems()),
    ];
    if (problems.length > 0) {
      throw new Error(problems.join('; '));
    }
  }

  /**
   * Fails unless the space header and the New Tab row are in their full form and the footer button still shows
   * its icon.
   */
  public async expectFull(): Promise<void> {
    const reading = await this.bar();
    const header = await this.header();
    const row = await this.newTab();
    const footer = await this.footerProblems();
    const problems = [
      ...(reading.narrow ? [`the tab bar is still marked narrow at ${Math.round(reading.width)} px`] : []),
      ...(header.shown.includes('name') ? [] : ['the space header does not show the space name']),
      ...(header.chevron ? ['the space header still draws the compact chevron'] : []),
      ...(row.label ? [] : ['the New Tab row does not show its label']),
      ...footer,
    ];
    if (problems.length > 0) {
      throw new Error(problems.join('; '));
    }
  }
}
