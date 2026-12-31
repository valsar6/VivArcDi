import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { CONTROLS_PANEL, expectThat } from './siteControls.js';

export const SITE_DATA_BUTTON = `${CONTROLS_PANEL} section[data-vivarcdi-section="footer"] button[data-vivarcdi-site-data]`;
export const SITE_DATA_DIALOG = `${CONTROLS_PANEL} [data-vivarcdi-site-data-dialog]`;
export const SITE_DATA_CLEAR = `${SITE_DATA_DIALOG} button[data-vivarcdi-site-data-clear]`;

const GONE_WAIT_MS = 3000;

const COUNT_OF = (name: 'cookies' | 'storages'): string =>
  `${SITE_DATA_DIALOG} [data-vivarcdi-site-data-row="${name}"] [data-vivarcdi-site-data-count]`;

/**
 * @param driver The lab driver.
 * @returns Whether this platform shows VivArcDi's own site data dialog, as Linux does.
 */
export async function showsOwnSiteDataDialog(driver: Driver): Promise<boolean> {
  return (await driver.evaluate<string>('navigator.platform')).startsWith('Linux');
}

/**
 * Clicks Cookies and site data in the open panel and waits until VivArcDi's dialog is shown.
 *
 * @param driver The lab driver.
 * @throws {Error} When the button is not there or the dialog does not open.
 */
export async function openSiteDataDialog(driver: Driver): Promise<void> {
  const enabled = `${SITE_DATA_BUTTON}:not([aria-disabled="true"])`;
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(enabled)})`,
    'the panel has no Cookies and site data button to open the dialog',
  );
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(SITE_DATA_BUTTON)}).scrollIntoView({ block: 'nearest' })`);
  await driver.click(SITE_DATA_BUTTON);
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)})`,
    'the site data dialog did not open',
  );
}

/**
 * Waits until the dialog has read the counts of the site, or has failed to.
 *
 * @param driver The lab driver.
 * @throws {Error} When the dialog stays in the reading state.
 */
export async function siteDataLoaded(driver: Driver): Promise<void> {
  const counts = quoteForJavaScriptSource(COUNT_OF('cookies'));
  const other = quoteForJavaScriptSource(COUNT_OF('storages'));
  const failed = quoteForJavaScriptSource(`${SITE_DATA_DIALOG} [data-vivarcdi-site-data-status="failed"]`);
  await expectThat(
    driver,
    `(() => {
      const cookies = document.querySelector(${counts})?.textContent;
      const storages = document.querySelector(${other})?.textContent;
      if (cookies === undefined || storages === undefined) return false;
      return document.querySelector(${failed}) !== null || (cookies !== '…' && storages !== '…');
    })()`,
    'the site data dialog stays in the reading state',
  );
}

/**
 * Closes the site data dialog with Escape and waits until it is gone.
 *
 * @param driver The lab driver.
 * @throws {Error} When the dialog stays open.
 */
export async function closeSiteDataDialog(driver: Driver): Promise<void> {
  await driver.press('Escape');
  await driver
    .waitFor(`!document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)})`, GONE_WAIT_MS)
    .catch(() => Promise.reject(new Error('the site data dialog did not close on Escape')));
}
