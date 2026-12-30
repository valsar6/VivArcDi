import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, leaveBar, waitStill } from './addressPopups.js';
import { expectClosed } from './panelActions.js';
import { SITE_SHORTCUT } from './popupWindows.js';
import { CONTROLS_PANEL, expectThat, openSiteControls } from './siteControls.js';

const button = quoteForJavaScriptSource(SITE_SHORTCUT);
const FOCUSED = `document.activeElement === document.querySelector(${button})`;

async function barWidth(driver: Driver): Promise<number> {
  await leaveBar(driver);
  await waitStill(driver, driver.selector('tabBar'));
  return driver.evaluate<number>(`document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))}).getBoundingClientRect().width`);
}

async function withPointer(driver: Driver): Promise<void> {
  const before = await barWidth(driver);
  await openSiteControls(driver);
  await driver.press('Escape');
  await expectClosed(driver, 'Escape did not close the panel opened with the pointer');
  await leaveBar(driver);
  const bar = `document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))})`;
  await driver.waitFor(`${bar}.getBoundingClientRect().width <= ${before + 1}`).catch(async () => {
    const state = await driver.evaluate<string>(`${bar}.getBoundingClientRect().width + ' px, bar "' + ${bar}.className + '", focus on ' + document.activeElement.outerHTML.slice(0, 160)`);
    throw new Error(`the narrow bar stays wide after Escape: ${before} px -> ${state}`);
  });
  if (await driver.evaluate<boolean>(FOCUSED)) {
    throw new Error('the focus stays on the Site controls button after a pointer opening');
  }
}

async function withKeyboard(driver: Driver): Promise<void> {
  await driver.evaluate(`(document.querySelector(${button}).focus(), true)`);
  await driver.press('Enter');
  await driver.waitForElement(CONTROLS_PANEL);
  await driver.press('Escape');
  await expectClosed(driver, 'Escape did not close the panel opened with the keyboard');
  await expectThat(driver, FOCUSED, 'the focus did not return to the Site controls button');
}

const scenario: Scenario = {
  name: 'escape on the panel leaves the narrow bar as it was',
  spec: '096',
  run: (driver) =>
    withAddressInTabBar(driver, () =>
      inPlacement(driver, 'compact', async () => {
        await withPointer(driver);
        await withKeyboard(driver);
      }),
    ),
};

export default scenario;
