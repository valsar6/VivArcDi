import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { closeSettingsTabs, pressSettingsShortcut, SETTINGS_PATH, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';

export const VIVARCDI_THEMES = ['vivarcdi-light', 'vivarcdi-pink', 'vivarcdi-green', 'vivarcdi-dark', 'vivarcdi-pure-dark'];

const FOLLOW_WAIT_MS = 10_000;
const POLL_MS = 100;
const SETTLE_MS = 2_000;

/** What a window or the settings page shows behind its content, with the color of the text on it. */
export interface Worn {
  /** The gradient, or `none`. */
  image: string;
  /** The color, or an empty text under a gradient. */
  ground: string;
  ink: string;
}

const PAGE_CODE = `(() => {
  const ground = getComputedStyle(document.documentElement);
  return {
    colored: document.documentElement.getAttribute('data-vivarcdi-colors'),
    worn: {
      image: ground.backgroundImage,
      ground: ground.backgroundImage === 'none' ? ground.backgroundColor : '',
      ink: getComputedStyle(document.getElementById('settings-heading')).color,
    },
  };
})()`;

/** The settings page as it is painted. */
export interface PaintedPage {
  /** `light` or `dark`, or null while the page has no colors. */
  colored: string | null;
  worn: Worn;
}

function wornCode(driver: Driver, space: string, ink: string, gradient: string): string {
  return `(() => {
    const probe = document.createElement('span');
    document.querySelector(${quoteForJavaScriptSource(driver.selector('browser'))}).append(probe);
    probe.style.backgroundColor = ${quoteForJavaScriptSource(space)};
    probe.style.color = ${quoteForJavaScriptSource(ink)};
    probe.style.backgroundImage = ${quoteForJavaScriptSource(gradient)};
    const { backgroundColor, backgroundImage, color } = getComputedStyle(probe);
    const worn = { image: backgroundImage, ground: backgroundImage === 'none' ? backgroundColor : '', ink: color };
    probe.remove();
    return worn;
  })()`;
}

/**
 * @param driver The driver of a window.
 * @returns What the tab column of the window shows.
 */
export function windowWears(driver: Driver): Promise<Worn> {
  return driver.evaluate<Worn>(wornCode(driver, 'var(--vivarcdi-space)', 'var(--vivarcdi-ink)', 'var(--vivarcdi-gradient, none)'));
}

/**
 * @param driver The driver of a window.
 * @returns What a page in the plain colors of the active Vivaldi theme shows.
 */
export function vivaldiThemeWears(driver: Driver): Promise<Worn> {
  return driver.evaluate<Worn>(wornCode(driver, 'var(--colorBg)', 'var(--colorFg)', 'none'));
}

/**
 * @param driver The lab driver.
 * @returns What the open settings page shows.
 */
export function readPage(driver: Driver): Promise<PaintedPage> {
  return driver.evaluateInTab<PaintedPage>(SETTINGS_PATH, PAGE_CODE);
}

/**
 * Waits until the settings page shows the given colors.
 *
 * @param driver The lab driver of the window that holds the page.
 * @param expected Reads the colors the page has to show; read again each time, because they may still be changing.
 * @param what Names the check in the error.
 * @returns The page once it matches.
 * @throws {Error} With both sets of colors when they do not become the same.
 */
export async function waitForPageColors(driver: Driver, expected: () => Promise<Worn>, what: string): Promise<PaintedPage> {
  const deadline = Date.now() + FOLLOW_WAIT_MS;
  for (;;) {
    const page = await readPage(driver);
    const wanted = await expected();
    if (page.colored !== null && JSON.stringify(page.worn) === JSON.stringify(wanted)) {
      return page;
    }
    if (Date.now() >= deadline) {
      throw new Error(`${what}: the settings page shows ${JSON.stringify(page)}, expected ${JSON.stringify(wanted)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/**
 * Waits for the transitions of the settings page to end, so that no color is read halfway.
 *
 * @param driver The lab driver.
 */
export async function settlePage(driver: Driver): Promise<void> {
  await driver.evaluateInTab(SETTINGS_PATH, `Promise.race([
    Promise.allSettled(document.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), ${SETTLE_MS})),
  ])`);
}

/**
 * Runs a check with the settings page open, then closes the page.
 *
 * @param driver The lab driver.
 * @param check The check.
 */
export async function withSettingsPage(driver: Driver, check: () => Promise<void>): Promise<void> {
  try {
    await pressSettingsShortcut(driver);
    await waitForSettingsContent(driver, await waitForSettingsTab(driver));
    await check();
  } finally {
    await closeSettingsTabs(driver);
  }
}
