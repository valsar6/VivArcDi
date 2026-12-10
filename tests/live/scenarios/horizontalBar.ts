import type { Driver } from '../../../scripts/live/Driver.js';
import { ANCHOR_ATTRIBUTE } from '../../../src/core/dom/TabBarAnchor.js';
import { atPosition } from './popupWindows.js';

export interface BarReading {
  stripWidth: number;
  headers: number;
  tabs: number;
  hostWidth: number | null;
}

const EXTRA_TABS = 2;
const READ_WAIT_MS = 5000;
const POLL_MS = 100;
const HOST = `[${ANCHOR_ATTRIBUTE}]`;

/**
 * Opens tabs next to the single tab of the reset window, so that the strip has several to show.
 *
 * @param driver The lab driver.
 */
export async function openExtraTabs(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    for (let index = 0; index < ${EXTRA_TABS}; index += 1) {
      await chrome.tabs.create({ url: 'about:blank#horizontal-' + index });
    }
  })()`);
}

/**
 * @param driver The lab driver.
 * @returns The width of the tab strip, how many tab headers it holds, how many tabs the window has, and
 *   the width of the anchor host, null when the host is not in the document.
 */
export async function readBar(driver: Driver): Promise<BarReading> {
  const strip = JSON.stringify(driver.selector('tabStrip'));
  return driver.evaluate<BarReading>(`(async () => {
    const strip = document.querySelector(${strip});
    const host = document.querySelector(${JSON.stringify(HOST)});
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return {
      stripWidth: strip ? strip.getBoundingClientRect().width : 0,
      headers: strip ? strip.querySelectorAll('.tab-header').length : 0,
      tabs: tabs.length,
      hostWidth: host ? host.getBoundingClientRect().width : null,
    };
  })()`);
}

function describe(position: string, reading: BarReading): string {
  return `at ${position}: the strip is ${Math.round(reading.stripWidth)} px wide with ${reading.headers} tab headers for ${reading.tabs} tabs, the anchor host is ${reading.hostWidth === null ? 'absent' : `${Math.round(reading.hostWidth)} px wide`}`;
}

const lostTabs = (reading: BarReading): boolean => reading.stripWidth <= 0 || reading.headers !== reading.tabs;

/**
 * Waits for the strip to show every tab of the window, then checks it.
 *
 * @param driver The lab driver.
 * @param position The position the bar is at, for the message.
 * @throws {Error} When the strip is 0 px wide or misses a tab header.
 */
export async function expectTabsKept(driver: Driver, position: string): Promise<void> {
  const deadline = Date.now() + READ_WAIT_MS;
  let reading = await readBar(driver);
  while (lostTabs(reading) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    reading = await readBar(driver);
  }
  if (lostTabs(reading) || reading.tabs <= EXTRA_TABS) {
    throw new Error(`the tab strip lost its tabs ${describe(position, reading)}`);
  }
}

/**
 * @param driver The lab driver.
 * @param position The position the bar is at, for the message.
 * @throws {Error} When the anchor host is in a horizontal bar and takes space.
 */
export async function expectNoHostSpace(driver: Driver, position: string): Promise<void> {
  const reading = await readBar(driver);
  if (reading.hostWidth !== null && reading.hostWidth > 0) {
    throw new Error(`the anchor host takes space in the bar ${describe(position, reading)}`);
  }
}

/**
 * @param driver The lab driver.
 * @returns Whether the anchor host is in the document.
 */
export async function hostShown(driver: Driver): Promise<boolean> {
  return driver.exists(HOST);
}

/**
 * Runs the check of a tab bar at one position with several tabs open.
 *
 * @param driver The lab driver.
 * @param position `top` or `bottom`.
 */
export async function keepsItsTabsAt(driver: Driver, position: string): Promise<void> {
  await openExtraTabs(driver);
  await atPosition(driver, position, async () => {
    await expectTabsKept(driver, position);
    await expectNoHostSpace(driver, position);
  });
}
