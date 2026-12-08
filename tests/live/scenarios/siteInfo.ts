import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { TAB_BAR_FIELD, waitForButtons } from './addressActions.js';
import { INFO, openPanel, openPanelByFocus } from './addressEdit.js';
import { HAS_BOOKMARK_POPUP, hoverNarrowBar, openBookmark, waitStill } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { productDefect } from './productDefect.js';

const POPUP_WAIT_MS = 3000;

async function atBottom(driver: Driver): Promise<boolean> {
  const bars = [driver.selector('tabsContainer'), driver.selector('tabBar')].map(quoteForJavaScriptSource).join(', ');
  return driver.evaluate<boolean>(`[${bars}].some((css) => document.querySelector(css)?.classList.contains('bottom') === true)`);
}

/**
 * Opens Vivaldi's site info popup as a person does since spec 096: a click on the address field, then on the
 * info icon of the address panel. In a narrow bar the pointer first goes onto the bar; in the bottom bar the
 * field cannot be clicked, so it takes the focus instead.
 *
 * @param driver The lab driver.
 * @throws {Error} When the address panel does not appear, or the popup does not, which is issue #478.
 */
export async function openSiteInfo(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site info cannot be opened');
  await hoverNarrowBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  await ((await atBottom(driver)) ? openPanelByFocus(driver) : openPanel(driver));
  await clickInfoIcon(driver).catch((error: unknown) =>
    Promise.reject(
      productDefect(
        'opening the site info',
        `known failure, issue #478: the info icon of the address panel cannot be clicked: ${String(error)}`,
      ),
    ),
  );
}

async function clickInfoIcon(driver: Driver): Promise<void> {
  await driver.click(INFO);
  const popup = quoteForJavaScriptSource(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup})`, POPUP_WAIT_MS);
}

/**
 * @param placement Where the sidebar is.
 * @returns The popups that exist there, with how to open each: site info always, bookmark where the
 *   native button has one.
 */
export function popupsIn(placement: Placement): Array<[string, (driver: Driver) => Promise<void>]> {
  const popups: Array<[string, (driver: Driver) => Promise<void>]> = [['site info', openSiteInfo]];
  return HAS_BOOKMARK_POPUP[placement] ? [...popups, ['bookmark', openBookmark]] : popups;
}
