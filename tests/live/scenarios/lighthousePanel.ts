import type { Driver } from '../../../scripts/live/Driver.js';
import { activeUrl, navigate, withAddressInTabBar } from './addressActions.js';
import { BOOKMARK_PAGE } from './addressPopups.js';
import {
  CONTROLS_PANEL,
  EXTENSION_MENU,
  findFixture,
  openSiteControls,
  readPins,
  restoreFixture,
  unfold,
} from './siteControls.js';
import type { Fixture } from './siteControls.js';

/** A web page with an origin, so that the whole panel is in use. */
export const WEB_PAGE = BOOKMARK_PAGE;
export const FOOTER = `${CONTROLS_PANEL} section[data-vivarcdi-section="footer"]`;

/**
 * Runs a check with the address field in the tab bar, on a web page and with the fixture extension, then puts
 * the page and the extension back.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 */
export async function onWebPageWithFixture(driver: Driver, check: (fixture: Fixture) => Promise<void>): Promise<void> {
  const fixture = await findFixture(driver);
  const pins = await readPins(driver);
  await withAddressInTabBar(driver, async () => {
    const before = await activeUrl(driver);
    try {
      await navigate(driver, WEB_PAGE);
      await check(fixture);
    } finally {
      await restoreFixture(driver, fixture, pins);
      await navigate(driver, before);
    }
  });
}

/**
 * Opens the panel and the menu of the fixture tile with a right click.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 */
export async function openTileMenu(driver: Driver, fixture: Fixture): Promise<void> {
  if (!(await driver.exists(CONTROLS_PANEL))) {
    await openSiteControls(driver);
  }
  await driver.waitForElement(fixture.tile);
  await unfold(driver, fixture);
  await driver.evaluate(`document.querySelector(${JSON.stringify(fixture.tile)}).scrollIntoView({ block: 'nearest' })`);
  await driver.rightClick(fixture.tile);
  await driver.waitForElement(EXTENSION_MENU);
}
