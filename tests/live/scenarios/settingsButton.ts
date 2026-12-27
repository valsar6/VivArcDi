import type { Driver } from '../../../scripts/live/Driver.js';
import { inPlacement, rectOf } from './addressPopups.js';
import type { Placement, Rect } from './addressPopups.js';
import { getPref } from './compactBar.js';
import { atPosition, insideProblems, windowSize } from './popupWindows.js';
import { waitForSettingsTab, waitForTitle } from './settingsPage.js';
import type { PageTab } from './settingsPage.js';
import { Toolbars, WAVE_ATTRIBUTE } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const PANELS = '#panels';
export const PANEL_TOOLBAR = '#panels #switch .toolbar-panel';
export const SETTINGS_BUTTON = '[data-vivarcdi-settings-button]';
export const SETTINGS_OPEN = '[data-vivarcdi-settings-open]';
export const SETTINGS_CARET = '[data-vivarcdi-settings-caret]';
export const WAVE_POPOVER = '[data-vivarcdi-wave-popover]';
export const WAVE_CONFIRM = '[data-vivarcdi-wave-confirm]';
export const WAVE_STATUS = '[data-vivarcdi-wave-status]';
export const WAVE_ICON = '[data-vivarcdi-wave-icon]';
export const PAGE_TITLE = 'VivArcDi Settings';

const ICON_ATTRIBUTE = 'data-vivarcdi-wave-icon';
const POSITION_PREF = 'vivaldi.tabs.bar.position';
const PANEL_BAR_POSITION = 'top';
const FRAME_MS = 50;
const NEAR = 2;
const MAX_GAP = 16;
const ALIVE = 1;
const HOVER_WAIT_MS = 10_000;
const SEEN_LENGTH = 200;

export function waveRow(wave: string): string {
  return `[data-vivarcdi-wave-row="${wave}"]`;
}

/**
 * Puts the tab bar at the top, where the panel bar shows with the single-column module on, runs the
 * body and puts the position back.
 *
 * @param driver The lab driver.
 * @param body What to check while the panel bar shows.
 */
export async function withPanelBarShown(driver: Driver, body: () => Promise<void>): Promise<void> {
  await atPosition(driver, PANEL_BAR_POSITION, body);
}

async function buttonProblem(driver: Driver): Promise<string | null> {
  return driver.evaluate<string | null>(`(() => {
    const panels = document.querySelector(${JSON.stringify(PANELS)});
    if (!panels) return 'the panel bar is not in the DOM';
    const toolbar = document.querySelector(${JSON.stringify(PANEL_TOOLBAR)});
    if (!toolbar) return 'the panel bar toolbar is not in the DOM';
    const container = document.querySelector(${JSON.stringify(SETTINGS_BUTTON)});
    if (!container) return 'the VivArcDi settings button is not in the panel bar';
    if (toolbar.lastElementChild !== container) return 'the VivArcDi settings button is not the last child of the panel bar toolbar';
    const open = container.querySelector(${JSON.stringify(SETTINGS_OPEN)});
    if (!open) return 'the VivArcDi settings button has no main button';
    const box = open.getBoundingClientRect();
    if (box.width < ${ALIVE} || box.height < ${ALIVE}) return 'the main button has no size';
    const style = getComputedStyle(container);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return 'the VivArcDi settings button is hidden';
    return null;
  })()`);
}

/**
 * Waits for the VivArcDi settings button and checks that it is the last child of the panel bar and visible.
 *
 * @param driver The lab driver.
 * @throws {Error} Naming what is wrong with the button.
 */
export async function expectSettingsButton(driver: Driver): Promise<void> {
  await driver.waitForElement(SETTINGS_BUTTON);
  await driver.waitForElement(SETTINGS_OPEN);
  const problem = await buttonProblem(driver);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/**
 * Waits until the button draws the icon of a wave, reading its icon attribute.
 *
 * @param driver The lab driver.
 * @param wave The wave id.
 */
export async function expectIcon(driver: Driver, wave: string): Promise<void> {
  await driver.waitFor(
    `document.querySelector(${JSON.stringify(WAVE_ICON)})?.getAttribute(${JSON.stringify(ICON_ATTRIBUTE)}) === ${JSON.stringify(wave)}`,
  );
}

/**
 * Chooses a wave through the published service and waits for the button icon to follow.
 *
 * @param driver The lab driver.
 * @param wave The wave id.
 */
export async function chooseThroughService(driver: Driver, wave: string): Promise<void> {
  await new Toolbars(driver).choose(wave);
  await expectIcon(driver, wave);
}

/**
 * Clicks the main button and waits for the settings page to load.
 *
 * @param driver The lab driver.
 * @returns The tab of the settings page.
 */
export async function openPageFromButton(driver: Driver): Promise<PageTab> {
  await driver.waitForElement(SETTINGS_OPEN);
  await driver.click(SETTINGS_OPEN);
  const tab = await waitForSettingsTab(driver);
  await waitForTitle(driver, tab.id, PAGE_TITLE);
  return tab;
}

function besideProblems(popover: Rect, button: Rect): string[] {
  const vertical = popover.top < button.bottom && popover.bottom > button.top;
  const gap = Math.max(popover.left - button.right, button.left - popover.right);
  const problems: string[] = [];
  if (!vertical) {
    problems.push('the popover is not level with the button');
  }
  if (gap < -NEAR) {
    problems.push('the popover overlaps the button');
  } else if (gap > MAX_GAP) {
    problems.push(`the popover is ${Math.round(gap)} px from the button`);
  }
  return problems;
}

async function expectPopoverPlace(driver: Driver): Promise<void> {
  const popover = await rectOf(driver, WAVE_POPOVER);
  const button = await rectOf(driver, SETTINGS_OPEN);
  const size = await windowSize(driver);
  const problems = [...insideProblems(popover, size), ...besideProblems(popover, button)];
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
}

/** What the wait for the pointer needs of the page and of the clock. */
export interface Pointer {
  hover(css: string): Promise<void>;
  nextFrame(): Promise<void>;
  isUnder(css: string): Promise<boolean>;
  seen(css: string): Promise<string>;
  now(): number;
}

function pointerOf(driver: Driver): Pointer {
  return {
    hover: (css) => driver.hover(css),
    nextFrame: () => driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, ${FRAME_MS})))`),
    isUnder: (css) => driver.evaluate<boolean>(`document.querySelector(${quoteForJavaScriptSource(css)})?.matches(':hover') === true`),
    seen: async (css): Promise<string> => {
      const { x, y } = await driver.centre(css);
      return driver.evaluate<string>(`(() => {
        const element = document.elementFromPoint(${x}, ${y});
        return element === null ? 'nothing' : element.outerHTML.slice(0, ${SEEN_LENGTH});
      })()`);
    },
    now: () => Date.now(),
  };
}

/**
 * Moves the pointer onto an element until the page says it is there. The page learns where the pointer is only
 * when it draws, and the lab sometimes draws no frame for several seconds, so each try waits for a frame.
 *
 * @param pointer The pointer and the page.
 * @param css Selector of the element.
 * @throws {Error} When the element does not get the pointer, with the element found at its centre.
 */
export async function hoverUntilUnderPointer(pointer: Pointer, css: string): Promise<void> {
  const deadline = pointer.now() + HOVER_WAIT_MS;
  for (let tries = 1; ; tries += 1) {
    await pointer.hover(css);
    await pointer.nextFrame();
    if (await pointer.isUnder(css)) {
      return;
    }
    if (pointer.now() >= deadline) {
      const seen = await pointer.seen(css).catch(() => 'an unreadable element');
      throw new Error(`${css} did not get the pointer within ${HOVER_WAIT_MS} ms and ${tries} tries; ${seen} is at its centre`);
    }
  }
}

/**
 * Opens the caret, checks where the popover is, chooses a wave and waits for the button and the body to follow.
 *
 * @param driver The lab driver.
 * @param wave The wave id to choose.
 */
export async function applyWaveFromCaret(driver: Driver, wave: string): Promise<void> {
  await driver.waitForElement(SETTINGS_CARET);
  await driver.click(SETTINGS_CARET);
  await driver.waitForElement(WAVE_POPOVER);
  await expectPopoverPlace(driver);
  await hoverUntilUnderPointer(pointerOf(driver), waveRow(wave));
  await driver.click(waveRow(wave));
  if (await driver.exists(WAVE_CONFIRM)) {
    await driver.click(WAVE_CONFIRM);
  }
  await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(wave)}`);
  await expectIcon(driver, wave);
}

/**
 * Opens the caret, picks a wave that needs a confirmation and reads what the popover says, without confirming.
 *
 * @param driver The lab driver.
 * @param wave The wave id to pick.
 * @returns The text of the message, with the label of its button.
 */
export async function askWaveFromCaret(driver: Driver, wave: string): Promise<string> {
  await driver.waitForElement(SETTINGS_CARET);
  await driver.click(SETTINGS_CARET);
  await driver.waitForElement(WAVE_POPOVER);
  await hoverUntilUnderPointer(pointerOf(driver), waveRow(wave));
  await driver.click(waveRow(wave));
  await driver.waitForElement(WAVE_CONFIRM);
  return driver.evaluate<string>(`document.querySelector(${quoteForJavaScriptSource(WAVE_STATUS)})?.textContent ?? ''`);
}

/**
 * Clicks the confirmation of the open popover and waits for the wave to be applied.
 *
 * @param driver The lab driver.
 * @param wave The wave id picked before.
 */
export async function acceptWave(driver: Driver, wave: string): Promise<void> {
  await driver.click(WAVE_CONFIRM);
  await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(wave)}`);
  await expectIcon(driver, wave);
}

/**
 * Opens the caret while the toolbar lists match no wave, chooses a wave and checks that the popover
 * with the confirmation is inside the window and that its button applies the wave.
 *
 * @param driver The lab driver.
 * @param wave The wave id to choose.
 */
export async function confirmWaveFromCaret(driver: Driver, wave: string): Promise<void> {
  await askWaveFromCaret(driver, wave);
  await expectPopoverPlace(driver);
  await acceptWave(driver, wave);
}

/**
 * Changes the layout and checks that the button is in the panel bar afterwards, moving the tab bar
 * between the top and the bottom where the panel bar shows. On Vivaldi 8.3 the lab does not rebuild
 * the panel bar when the tab bar moves, so the bar stays the same node and the button is never put
 * back; the put-back is proved by the unit test of AC-2 alone (spec 085, Q-5).
 *
 * @param driver The lab driver.
 * @throws {Error} When the button is not in the panel bar after the layout change.
 */
export async function expectButtonSurvivesRebuild(driver: Driver): Promise<void> {
  await expectSettingsButton(driver);
  const position = await getPref<string>(driver, POSITION_PREF);
  const target: Placement = position === 'bottom' ? 'top' : 'bottom';
  await inPlacement(driver, target, async () => {
    await driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, ${FRAME_MS})))`);
    await expectSettingsButton(driver);
  });
}
