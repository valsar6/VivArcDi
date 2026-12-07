import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { hiddenReason, hoverNarrowBar, rectOf } from './addressPopups.js';
import { afterOpen, closeWindow, gridProblem, insideProblems, SITE_SHORTCUT, windowSize } from './popupWindows.js';

const FIXTURE_NAME = 'VivArcDi fixture extension';
const PINS_KEY = quoteForJavaScriptSource('vivarcdi.pinnedExtensions');
const PANEL = '[data-vivarcdi-site-controls][data-vivarcdi-popup="controls"]';
const MENU = `${PANEL} [data-vivarcdi-panel-menu="extension"]`;

interface Fixture {
  id: string;
  tile: string;
  fieldButton: string;
}

function fixtureOf(id: string): Fixture {
  const extension = `[data-extension-id="${id}"]`;
  return {
    id,
    tile: `${PANEL} section[data-vivarcdi-section="extensions"] button[data-vivarcdi-extension-tile]${extension}`,
    fieldButton: `${TAB_BAR_FIELD} ${GROUP} button[data-vivarcdi-address-action="extensionShortcut"]${extension}`,
  };
}

async function findFixture(driver: Driver): Promise<Fixture> {
  const id = await driver.evaluate<string | null>(`new Promise((resolve) => chrome.management.getAll((all) =>
    resolve(all.find((item) => item.name === ${quoteForJavaScriptSource(FIXTURE_NAME)})?.id ?? null)))`);
  if (id === null) {
    throw new Error('the lab needs the fixture extension (--extension tests/live/fixtures/extension)');
  }
  return fixtureOf(id);
}

const enabledSource = (id: string): string =>
  `new Promise((resolve) => chrome.management.get(${quoteForJavaScriptSource(id)}, (item) => resolve(item.enabled)))`;

async function expectThat(driver: Driver, expression: string, problem: string): Promise<void> {
  await driver.waitFor(expression).catch(() => Promise.reject(new Error(problem)));
}

async function clickShown(driver: Driver, css: string): Promise<void> {
  await expectThat(driver, `document.querySelector(${quoteForJavaScriptSource(css)})`, `${css} is not in the DOM`);
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(css)}).scrollIntoView({ block: 'nearest' })`);
  await driver.click(css);
}

async function openPanel(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site controls panel cannot be opened');
  await hoverNarrowBar(driver);
  await driver.click(SITE_SHORTCUT);
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(PANEL)})`,
    'the site controls panel did not open after a click on the site controls button',
  );
  await afterOpen(driver);
}

async function panelProblems(driver: Driver): Promise<string[]> {
  const hidden = await hiddenReason(driver, PANEL);
  if (hidden) {
    return [hidden];
  }
  const outside = await driver.exists(`${driver.selector('browser')} > ${PANEL}[role="dialog"][aria-label="Site controls"]`);
  const grid = await gridProblem(driver, PANEL);
  return [
    ...(outside ? [] : ['the panel is not a dialog named "Site controls" that is a child of #browser']),
    ...(grid ? [grid] : []),
    ...insideProblems(await rectOf(driver, PANEL), await windowSize(driver)),
  ];
}

async function choose(driver: Driver, fixture: Fixture, item: string): Promise<void> {
  if (!(await driver.exists(MENU))) {
    await clickShown(driver, fixture.tile);
  }
  await clickShown(driver, `${MENU} button[data-vivarcdi-item="${item}"]:not([aria-disabled="true"])`);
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
  await choose(driver, fixture, 'turn-off');
  await expectEnabled(driver, fixture, false);
  await choose(driver, fixture, 'turn-on');
  await expectEnabled(driver, fixture, true);
}

async function unpin(driver: Driver, fixture: Fixture): Promise<void> {
  await choose(driver, fixture, 'unpin');
  await expectThat(
    driver,
    `!document.querySelector(${quoteForJavaScriptSource(fixture.fieldButton)})`,
    'the address field keeps the button of the unpinned fixture extension',
  );
}

async function pin(driver: Driver, fixture: Fixture): Promise<void> {
  if (await driver.exists(fixture.fieldButton)) {
    await unpin(driver, fixture);
  }
  await choose(driver, fixture, 'pin');
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(fixture.fieldButton)})`,
    'the address field of the tab bar has no button for the pinned fixture extension',
  );
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(`${fixture.tile}[data-vivarcdi-pinned]`)})`,
    'the tile of the pinned fixture extension has no pinned mark',
  );
}

async function closePanel(driver: Driver): Promise<void> {
  await closeWindow(driver, 'site');
  if (await driver.exists(PANEL)) {
    await driver.press('Escape');
  }
}

async function turnOn(driver: Driver, fixture: Fixture): Promise<void> {
  await driver.evaluate(`new Promise((resolve) => chrome.management.setEnabled(${quoteForJavaScriptSource(fixture.id)}, true, () => resolve(true)))`);
}

async function unpinLeftover(driver: Driver, fixture: Fixture): Promise<void> {
  if (await driver.exists(fixture.fieldButton)) {
    await openPanel(driver);
    await unpin(driver, fixture);
    await closePanel(driver);
  }
}

async function writePins(driver: Driver, pins: string | null): Promise<void> {
  const write = pins === null ? `chrome.storage.sync.remove(${PINS_KEY})` : `chrome.storage.sync.set({ [${PINS_KEY}]: JSON.parse(${quoteForJavaScriptSource(pins)}) })`;
  await driver.evaluate(`${write}.then(() => true)`);
}

async function restore(driver: Driver, fixture: Fixture, pins: string | null): Promise<void> {
  const noted = (what: string, step: Promise<void>): Promise<void> =>
    step.catch((error: unknown) => driver.note(`could not ${what}: ${String(error)}`));
  await noted('close the panel', closePanel(driver));
  await noted('turn the fixture extension on', turnOn(driver, fixture));
  await noted('unpin the fixture extension', unpinLeftover(driver, fixture));
  await noted('put the pinned extensions back', writePins(driver, pins));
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
    const pins = await driver.evaluate<string | null>(
      `chrome.storage.sync.get(${PINS_KEY}).then((items) => ${PINS_KEY} in items ? JSON.stringify(items[${PINS_KEY}]) : null)`,
    );
    await withAddressInTabBar(driver, async () => {
      try {
        await openPanel(driver);
        const problems = await panelProblems(driver);
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
        await expectListed(driver, fixture);
        await turnOffAndOn(driver, fixture);
        await pin(driver, fixture);
      } finally {
        await restore(driver, fixture, pins);
      }
    });
  },
};

export default scenario;
