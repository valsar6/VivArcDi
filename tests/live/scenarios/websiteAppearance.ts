import type { Driver } from '../../../scripts/live/Driver.js';
import { closeSettingsTabs, pressSettingsShortcut, SETTINGS_PATH, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';

export const SCHEME_PREF = 'vivaldi.PreferredColorScheme';
const SITE_ADDRESS = 'about:blank#website-appearance';
const SITE_SUFFIX = '#website-appearance';
const WAIT_MS = 10_000;

export type Choice = 'light' | 'dark' | 'auto';

const UNSAFE_JS_CHAR_MAP: Record<string, string> = {
  '<': '\\u003C',
  '>': '\\u003E',
  '/': '\\u002F',
  '\\': '\\\\',
  '\b': '\\b',
  '\f': '\\f',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  '\0': '\\0',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

function escapeUnsafeChars(str: string): string {
  return str.replace(/[<>/\\\b\f\n\r\t\0\u2028\u2029]/g, (ch) => UNSAFE_JS_CHAR_MAP[ch] ?? ch);
}

async function until(read: () => Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await read())) {
    if (Date.now() >= deadline) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

/**
 * @param driver The lab driver.
 * @returns The value of the website appearance preference.
 */
export function readScheme(driver: Driver): Promise<number> {
  return driver.evaluate<number>(() => new Promise((resolve) => vivaldi.prefs.get(SCHEME_PREF, (result) => resolve(result?.value))));
}

/**
 * @param driver The lab driver.
 * @returns Whether the open website is asked for its dark version.
 */
export function siteIsDark(driver: Driver): Promise<boolean> {
  return driver.evaluateInTab<boolean>(SITE_SUFFIX, `matchMedia('(prefers-color-scheme: dark)').matches`);
}

/**
 * Chooses a card of the Website appearance section and waits for the preference to follow.
 *
 * @param driver The lab driver.
 * @param choice The card.
 * @param value The preference value the card writes.
 */
export async function choose(driver: Driver, choice: Choice, value: number): Promise<void> {
  const card = escapeUnsafeChars(JSON.stringify(`#website-appearance button[data-vivarcdi-card="${choice}"]`));
  await until(
    () => driver.evaluateInTab<boolean>(SETTINGS_PATH, `(() => { const card = document.querySelector(${card}); if (!card || card.disabled) return false; card.click(); return true; })()`),
    `the ${choice} card`,
  );
  await until(async () => (await readScheme(driver)) === value, `${SCHEME_PREF} to be ${value}`);
}

/**
 * Runs a check with a website and the settings page open, then restores the preference.
 *
 * @param driver The lab driver.
 * @param check The check.
 */
export async function withAppearancePage(driver: Driver, check: () => Promise<void>): Promise<void> {
  const before = await readScheme(driver);
  const site = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(SITE_ADDRESS)} }).then((tab) => tab.id)`);
  try {
    await pressSettingsShortcut(driver);
    await waitForSettingsContent(driver, await waitForSettingsTab(driver));
    await check();
  } finally {
    await driver.evaluate(`vivaldi.prefs.set({ path: ${JSON.stringify(SCHEME_PREF)}, value: ${before} })`);
    await closeSettingsTabs(driver);
    await driver.evaluate(`chrome.tabs.remove(${site}).catch(() => undefined)`);
  }
}

/**
 * @param driver The lab driver.
 * @param dark The expected answer of the website.
 * @throws {Error} When the website does not follow in time.
 */
export function waitForSite(driver: Driver, dark: boolean): Promise<void> {
  return until(async () => (await siteIsDark(driver)) === dark, `the website to be ${dark ? 'dark' : 'light'}`);
}
