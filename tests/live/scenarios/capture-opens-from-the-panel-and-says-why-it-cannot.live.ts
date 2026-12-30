import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { onWebPageWithFixture } from './lighthousePanel.js';
import { getPref, setPref } from './compactBar.js';
import { addedAndShown, clickInPanel, expectClosed, pageAction, watchAdded } from './panelActions.js';
import { closeSiteControls, CONTROLS_PANEL, expectThat, openSiteControls } from './siteControls.js';

const STATUS_PREF = 'vivaldi.status_bar.display';
const AREA = '#capture-area';
const PRESSES = 5;
const GONE_WAIT_MS = 1000;

/** The overlay covers the whole window: every later step needs it gone, and it takes the focus late. */
async function closeSelection(driver: Driver): Promise<void> {
  for (let press = 0; press < PRESSES && (await driver.exists(AREA)); press++) {
    await driver.press('Escape');
    await driver.waitFor(`!document.querySelector('${AREA}')`, GONE_WAIT_MS).catch(() => undefined);
  }
  if (await driver.exists(AREA)) {
    throw new Error('the capture selection stays open after Escape');
  }
}

async function selection(driver: Driver): Promise<void> {
  await openSiteControls(driver);
  await watchAdded(driver);
  await clickInPanel(driver, pageAction('capture'));
  await expectClosed(driver, 'the panel stays open over the capture selection');
  try {
    await driver.waitForElement(AREA);
    driver.note(`added by Capture: ${JSON.stringify(await addedAndShown(driver))}`);
  } finally {
    await closeSelection(driver);
  }
}

async function reason(driver: Driver): Promise<void> {
  await openSiteControls(driver);
  await expectThat(driver, `document.querySelector(${JSON.stringify(pageAction('capture'))})?.getAttribute('aria-disabled') === 'true'`, 'Capture is not off without the status bar');
  await expectThat(driver, `/status bar/i.test(document.querySelector(${JSON.stringify(CONTROLS_PANEL)}).innerText)`, 'the panel does not say that Capture needs the status bar');
  await closeSiteControls(driver);
}

const scenario: Scenario = {
  name: 'capture opens from the panel and says why it cannot',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      const before = await getPref<string>(driver, STATUS_PREF);
      driver.note(`${STATUS_PREF}: ${JSON.stringify(before)}`);
      try {
        await setPref(driver, STATUS_PREF, 'on');
        await selection(driver);
        await setPref(driver, STATUS_PREF, 'off');
        await reason(driver);
      } finally {
        await setPref(driver, STATUS_PREF, before);
      }
    }),
};

export default scenario;
