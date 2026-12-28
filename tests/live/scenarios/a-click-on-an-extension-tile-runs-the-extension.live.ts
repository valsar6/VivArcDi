import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { afterOpen, closeWindow, readPopup } from './popupWindows.js';
import { armFixture, expectThat, findFixture, openSiteControls, readPins, resetFixture, restoreFixture, runFromPanel } from './siteControls.js';
import type { Fixture } from './siteControls.js';
import { systemClock, waitForPopupWindow } from './waits.js';

const FIXTURE_COLOR = '200,30,60,255';

const tileColor = (fixture: Fixture): string => `(() => {
  const icon = document.querySelector(${quoteForJavaScriptSource(`${fixture.tile} img`)});
  if (!icon?.complete || !icon.naturalWidth) return '';
  const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  context.drawImage(icon, icon.naturalWidth / 2, icon.naturalHeight / 2, 1, 1, 0, 0, 1, 1);
  return context.getImageData(0, 0, 1, 1).data.join();
})()`;

async function expectPopup(driver: Driver): Promise<void> {
  const outcome = await waitForPopupWindow(() => readPopup(driver), systemClock);
  if (outcome.state === 'gave-up') {
    throw new Error(`a click on the tile did not open the popup of the extension: ${JSON.stringify(outcome.cause)}`);
  }
  await afterOpen(driver);
}

/**
 * Needs the fixture extension, whose only icon is 128 px wide, in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 096`.
 */
const scenario: Scenario = {
  name: 'a click on an extension tile runs the extension',
  spec: '096',
  run: async (driver) => {
    const fixture = await findFixture(driver);
    const pins = await readPins(driver);
    await withAddressInTabBar(driver, async () => {
      try {
        await armFixture(driver, fixture);
        await openSiteControls(driver);
        await expectThat(driver, `${tileColor(fixture)} === '${FIXTURE_COLOR}'`, 'the tile does not show the icon of the fixture extension');
        await runFromPanel(driver, fixture);
        await expectPopup(driver);
      } finally {
        await closeWindow(driver, 'extension');
        await resetFixture(driver, fixture);
        await restoreFixture(driver, fixture, pins);
      }
    });
  },
};

export default scenario;
