import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectClosed } from './closeOutcome.js';
import { inHorizontalBars } from './horizontalAddress.js';
import { closeWindow, openWindow } from './popupWindows.js';
import { closeSiteControls, openSiteControls } from './siteControls.js';

async function checkExtensionShortcut(driver: Driver): Promise<void> {
  try {
    await openWindow(driver, 'extension');
  } catch (error) {
    await closeWindow(driver, 'extension');
    throw error;
  }
  expectClosed(await closeWindow(driver, 'extension'), 'after the extension popup opened from its shortcut');
}

async function checkSiteControls(driver: Driver): Promise<void> {
  try {
    await openSiteControls(driver);
  } finally {
    await closeSiteControls(driver);
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 080`.
 */
const scenario: Scenario = {
  name: 'address buttons open their popup in a top and bottom bar',
  spec: '080',
  run: async (driver) => {
    await inHorizontalBars(driver, async () => {
      await checkExtensionShortcut(driver);
      await checkSiteControls(driver);
    });
  },
};

export default scenario;
