import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { GROUP, TAB_BAR_FIELD, waitForButtons } from './addressActions.js';
import { hoverNarrowBar, leaveBar, waitStill } from './addressPopups.js';
import { afterOpen, SITE_SHORTCUT } from './popupWindows.js';

export const CONTROLS_PANEL = '[data-vivarcdi-site-controls][data-vivarcdi-popup="controls"]';
export const FIXTURE_NAME = 'VivArcDi fixture extension';

export const EXTENSION_MENU = `${CONTROLS_PANEL} [data-vivarcdi-panel-menu="extension"]`;
export const EXTENSION_FOLD = `${CONTROLS_PANEL} button[data-vivarcdi-extension-fold]`;
const PINS_KEY = quoteForJavaScriptSource('vivarcdi.pinnedExtensions');
const INNER_BOX = `${CONTROLS_PANEL} :is([data-vivarcdi-panel-menu], [data-vivarcdi-qr])`;
const GONE_WAIT_MS = 3000;

export interface Fixture {
  id: string;
  tile: string;
  fieldButton: string;
}

function fixtureOf(id: string): Fixture {
  const extension = `[data-extension-id="${id}"]`;
  return {
    id,
    tile: `${CONTROLS_PANEL} section[data-vivarcdi-section="extensions"] button[data-vivarcdi-extension-tile]${extension}`,
    fieldButton: `${TAB_BAR_FIELD} ${GROUP} button[data-vivarcdi-address-action="extensionShortcut"]${extension}`,
  };
}

/**
 * @param driver The lab driver.
 * @returns The fixture extension of the lab Vivaldi, null when the lab was started without it.
 */
export async function installedFixture(driver: Driver): Promise<Fixture | null> {
  const id = await driver.evaluate<string | null>(`new Promise((resolve) => chrome.management.getAll((all) =>
    resolve(all.find((item) => item.name === ${quoteForJavaScriptSource(FIXTURE_NAME)})?.id ?? null)))`);
  return id === null ? null : fixtureOf(id);
}

/**
 * @param driver The lab driver.
 * @returns The fixture extension of the lab Vivaldi.
 * @throws {Error} When it is not installed.
 */
export async function findFixture(driver: Driver): Promise<Fixture> {
  const fixture = await installedFixture(driver);
  if (fixture === null) {
    throw new Error('the lab needs the fixture extension (--extension tests/live/fixtures/extension)');
  }
  return fixture;
}

/**
 * @param driver The lab driver.
 * @param expression JavaScript source that becomes truthy.
 * @param problem The message when it does not.
 * @throws {Error} With that message.
 */
export async function expectThat(driver: Driver, expression: string, problem: string): Promise<void> {
  await driver.waitFor(expression).catch(() => Promise.reject(new Error(problem)));
}

/**
 * Opens the site controls panel with a real click on the site-controls button of ours.
 *
 * @param driver The lab driver.
 * @throws {Error} When the panel does not open.
 */
export async function openSiteControls(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site controls panel cannot be opened');
  await hoverNarrowBar(driver);
  await waitStill(driver, SITE_SHORTCUT);
  await driver.click(SITE_SHORTCUT);
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)})`,
    'the site controls panel did not open after a click on the site controls button',
  );
  await afterOpen(driver);
}

/** Escape closes a box open inside the panel before the panel itself. */
async function closeInnerBox(driver: Driver): Promise<void> {
  if (await driver.exists(INNER_BOX)) {
    await driver.press('Escape');
    await driver
      .waitFor(`!document.querySelector(${quoteForJavaScriptSource(INNER_BOX)})`, GONE_WAIT_MS)
      .catch(() => Promise.reject(new Error('the box open inside the site controls panel did not close on Escape')));
  }
}

/**
 * Closes the site controls panel with Escape, if it is open, and moves the pointer off the bar.
 *
 * @param driver The lab driver.
 * @throws {Error} When the panel stays open.
 */
export async function closeSiteControls(driver: Driver): Promise<void> {
  if (await driver.exists(CONTROLS_PANEL)) {
    await closeInnerBox(driver);
    await driver.press('Escape');
    await driver
      .waitFor(`!document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)})`, GONE_WAIT_MS)
      .catch(() => Promise.reject(new Error('the site controls panel did not close on Escape')));
  }
  await leaveBar(driver).catch(() => undefined);
}

async function scrollTo(driver: Driver, css: string): Promise<void> {
  await expectThat(driver, `document.querySelector(${quoteForJavaScriptSource(css)})`, `${css} is not in the DOM`);
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(css)}).scrollIntoView({ block: 'nearest' })`);
}

/**
 * Runs the fixture extension with a real click on its tile, in the open panel.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @throws {Error} When the tile is not there or the panel stays open.
 */
export async function runFromPanel(driver: Driver, fixture: Fixture): Promise<void> {
  await scrollTo(driver, fixture.tile);
  await driver.click(fixture.tile);
  await driver
    .waitFor(`!document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)})`, GONE_WAIT_MS)
    .catch(() => Promise.reject(new Error('the site controls panel stays open after a click on a tile')));
}

/**
 * Opens the folded group of the turned-off extensions when the fixture tile is in it.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 */
export async function unfold(driver: Driver, fixture: Fixture): Promise<void> {
  const folded = await driver.evaluate<boolean>(
    `document.querySelector(${quoteForJavaScriptSource(fixture.tile)})?.checkVisibility() === false`,
  );
  if (folded) {
    await driver.click(EXTENSION_FOLD);
  }
}

/**
 * Chooses an item in the menu of the fixture extension, in the open panel; a right click opens the menu.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @param item The item id.
 * @throws {Error} When the tile or the enabled item is not there.
 */
export async function chooseItem(driver: Driver, fixture: Fixture, item: string): Promise<void> {
  if (!(await driver.exists(EXTENSION_MENU))) {
    await unfold(driver, fixture);
    await scrollTo(driver, fixture.tile);
    await driver.rightClick(fixture.tile);
  }
  const button = `${EXTENSION_MENU} button[data-vivarcdi-item="${item}"]:not([aria-disabled="true"])`;
  await scrollTo(driver, button);
  await driver.click(button);
}

/**
 * Unpins the fixture extension in the open panel and waits until its button leaves the field.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @throws {Error} When the button stays.
 */
export async function unpinFromPanel(driver: Driver, fixture: Fixture): Promise<void> {
  await chooseItem(driver, fixture, 'unpin');
  await expectThat(
    driver,
    `!document.querySelector(${quoteForJavaScriptSource(fixture.fieldButton)})`,
    'the address field keeps the button of the unpinned fixture extension',
  );
}

/**
 * Pins the fixture extension in the open panel and waits for its button in the field.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @throws {Error} When no button appears.
 */
export async function pinFromPanel(driver: Driver, fixture: Fixture): Promise<void> {
  await chooseItem(driver, fixture, 'pin');
  await expectThat(
    driver,
    `document.querySelector(${quoteForJavaScriptSource(fixture.fieldButton)})`,
    'the address field of the tab bar has no button for the pinned fixture extension',
  );
}

/**
 * @param driver The lab driver.
 * @returns The stored pins as JSON, or null when nothing is stored.
 */
export async function readPins(driver: Driver): Promise<string | null> {
  return driver.evaluate<string | null>(
    `chrome.storage.sync.get(${PINS_KEY}).then((items) => ${PINS_KEY} in items ? JSON.stringify(items[${PINS_KEY}]) : null)`,
  );
}

async function writePins(driver: Driver, pins: string | null): Promise<void> {
  const write = pins === null ? `chrome.storage.sync.remove(${PINS_KEY})` : `chrome.storage.sync.set({ [${PINS_KEY}]: JSON.parse(${quoteForJavaScriptSource(pins)}) })`;
  await driver.evaluate(`${write}.then(() => true)`);
}

async function turnOn(driver: Driver, fixture: Fixture): Promise<void> {
  await driver.evaluate(`new Promise((resolve) => chrome.management.setEnabled(${quoteForJavaScriptSource(fixture.id)}, true, () => resolve(true)))`);
}

const messageSource = (id: string, message: 'reset' | 'arm'): string =>
  `new Promise((resolve) => chrome.runtime.sendMessage(${quoteForJavaScriptSource(id)}, '${message}', (answer) =>
    resolve(chrome.runtime.lastError === undefined && answer === true)))`;

/**
 * Puts the fixture extension back as it was installed: no popup on its action, no badge and no clicks
 * counted, whatever earlier scenarios clicked. Vivaldi keeps the popup the action set even when the
 * extension is turned off and on, so the fixture resets itself on a message.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @throws {Error} When the fixture does not answer the reset.
 */
export async function resetFixture(driver: Driver, fixture: Fixture): Promise<void> {
  if (!(await driver.evaluate<boolean>(messageSource(fixture.id, 'reset')))) {
    throw new Error('the fixture extension did not answer the reset message; the lab needs the current tests/live/fixtures/extension');
  }
}

/**
 * Gives the action of the fixture extension its popup at once, so that the first click on the shortcut opens
 * the native popup instead of only running `onClicked`, whatever an earlier scenario left.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @throws {Error} When the fixture does not answer the arm message.
 */
export async function armFixture(driver: Driver, fixture: Fixture): Promise<void> {
  if (!(await driver.evaluate<boolean>(messageSource(fixture.id, 'arm')))) {
    throw new Error('the fixture extension did not answer the arm message; the lab needs the current tests/live/fixtures/extension');
  }
}

async function unpinLeftover(driver: Driver, fixture: Fixture): Promise<void> {
  if (await driver.exists(fixture.fieldButton)) {
    await openSiteControls(driver);
    await unpinFromPanel(driver, fixture);
    await closeSiteControls(driver);
  }
}

/**
 * Puts back what a scenario changed: the panel closed, the fixture on and unpinned, the stored pins as they
 * were. Never throws; a step that fails is noted.
 *
 * @param driver The lab driver.
 * @param fixture The fixture extension.
 * @param pins The stored pins read before, from {@link readPins}.
 */
export async function restoreFixture(driver: Driver, fixture: Fixture, pins: string | null): Promise<void> {
  const noted = (what: string, step: Promise<void>): Promise<void> =>
    step.catch((error: unknown) => driver.note(`could not ${what}: ${String(error)}`));
  await noted('close the panel', closeSiteControls(driver));
  await noted('turn the fixture extension on', turnOn(driver, fixture));
  await noted('unpin the fixture extension', unpinLeftover(driver, fixture));
  await noted('put the pinned extensions back', writePins(driver, pins));
}

async function pinned(driver: Driver, fixture: Fixture, check: () => Promise<void>): Promise<void> {
  const pins = await readPins(driver);
  try {
    await openSiteControls(driver);
    if (!(await driver.exists(fixture.fieldButton))) {
      await pinFromPanel(driver, fixture);
    }
    await closeSiteControls(driver);
    await check();
  } finally {
    await restoreFixture(driver, fixture, pins);
  }
}

/**
 * Runs a check with the fixture extension pinned to the address field, then restores the pins, also when the
 * check fails. Call it with the address field already in the tab bar.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 * @throws {Error} When the fixture extension is not installed or cannot be pinned.
 */
export async function withPinnedFixture(driver: Driver, check: () => Promise<void>): Promise<void> {
  await pinned(driver, await findFixture(driver), check);
}

/**
 * Like {@link withPinnedFixture}, for a check that also holds in a lab without the fixture extension.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 */
export async function withFixturePinnedIfInstalled(driver: Driver, check: () => Promise<void>): Promise<void> {
  const fixture = await installedFixture(driver);
  await (fixture === null ? check() : pinned(driver, fixture, check));
}
