import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { hiddenReason, rectOf } from './addressPopups.js';
import { gridProblem, insideProblems, windowSize } from './popupWindows.js';
import {
  chooseItem,
  CONTROLS_PANEL,
  expectThat,
  findFixture,
  FIXTURE_NAME,
  openSiteControls,
  pinFromPanel,
  readPins,
  restoreFixture,
  unpinFromPanel,
} from './siteControls.js';
import type { Fixture } from './siteControls.js';

const enabledSource = (id: string): string =>
  `new Promise((resolve) => chrome.management.get(${quoteForJavaScriptSource(id)}, (item) => resolve(item.enabled)))`;

async function panelProblems(driver: Driver): Promise<string[]> {
  const hidden = await hiddenReason(driver, CONTROLS_PANEL);
  if (hidden) {
    return [hidden];
  }
  const outside = await driver.exists(`${driver.selector('browser')} > ${CONTROLS_PANEL}[role="dialog"][aria-label="Site controls"]`);
  const grid = await gridProblem(driver, CONTROLS_PANEL);
  return [
    ...(outside ? [] : ['the panel is not a dialog named "Site controls" that is a child of #browser']),
    ...(grid ? [grid] : []),
    ...insideProblems(await rectOf(driver, CONTROLS_PANEL), await windowSize(driver)),
  ];
}

async function expectEnabled(driver: Driver, fixture: Fixture, enabled: boolean): Promise<void> {
  const off = `${fixture.tile}[data-vivarcdi-off]`;
  await expectThat(
    driver,
    `${enabledSource(fixture.id)}.then((now) => now === ${enabled})`,
    `chrome.management does not report the fixture extension as ${enabled ? 'enabled' : 'disabled'}`,
  );
  await expectThat(
    driver,
    `(document.querySelector(${quoteForJavaScriptSource(off)}) === null) === ${enabled}`,
    `the tile ${enabled ? 'still looks' : 'does not look'} turned off`,
  );
}

async function expectListed(driver: Driver, fixture: Fixture): Promise<void> {
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(`${fixture.tile}[aria-label="${FIXTURE_NAME}"]`)})`,
    'the panel has no tile named after the fixture extension',
  );
}

async function turnOffAndOn(driver: Driver, fixture: Fixture): Promise<void> {
  await chooseItem(driver, fixture, 'turn-off');
  await expectEnabled(driver, fixture, false);
  await chooseItem(driver, fixture, 'turn-on');
  await expectEnabled(driver, fixture, true);
}

async function pin(driver: Driver, fixture: Fixture): Promise<void> {
  if (await driver.exists(fixture.fieldButton)) {
    await unpinFromPanel(driver, fixture);
  }
  await pinFromPanel(driver, fixture);
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(`${fixture.tile}[data-vivarcdi-pinned]`)})`,
    'the tile of the pinned fixture extension has no pinned mark',
  );
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 096`.
 */
const scenario: Scenario = {
  name: 'site controls panel manages the fixture extension',
  spec: '096',
  run: async (driver) => {
    const fixture = await findFixture(driver);
    const pins = await readPins(driver);
    await withAddressInTabBar(driver, async () => {
      try {
        await openSiteControls(driver);
        const problems = await panelProblems(driver);
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
        await expectListed(driver, fixture);
        await turnOffAndOn(driver, fixture);
        await pin(driver, fixture);
      } finally {
        await restoreFixture(driver, fixture, pins);
      }
    });
  },
};

export default scenario;
