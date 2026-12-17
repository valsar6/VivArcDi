import type { Driver } from '../../../scripts/live/Driver.js';
import { applyPref, getPref } from './compactBar.js';
import { settle } from './addressPopups.js';

export const AUTO_HIDE_PREF = 'vivaldi.auto_hide.tab_bar';

const hasAutoHide = (driver: Driver): string => `document.querySelector(${JSON.stringify(driver.selector('browser'))})?.classList.contains('auto-hide') === true`;

/**
 * Sets the sidebar to auto-hide, runs a check, and puts the preference back as it was.
 *
 * @param driver The lab driver.
 * @param check What to look at while the sidebar auto-hides.
 */
export async function withAutoHide(driver: Driver, check: () => Promise<void>): Promise<void> {
  const original = (await getPref<boolean | undefined>(driver, AUTO_HIDE_PREF)) === true;
  try {
    await applyPref(driver, AUTO_HIDE_PREF, true);
    await driver.waitFor(hasAutoHide(driver));
    await settle(driver);
    await check();
  } finally {
    await applyPref(driver, AUTO_HIDE_PREF, original);
    await driver.waitFor(`!(${hasAutoHide(driver)})`).catch((error: unknown) => driver.note(`the sidebar did not leave auto-hide: ${String(error)}`));
    await settle(driver).catch(() => undefined);
  }
}
