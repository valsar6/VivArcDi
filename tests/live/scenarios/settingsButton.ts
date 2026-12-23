import type { Driver } from '../../../scripts/live/Driver.js';
import { inPlacement, rectOf } from './addressPopups.js';
import type { Placement, Rect } from './addressPopups.js';
import { getPref } from './compactBar.js';
import type { GestureLog } from './gestureLog.js';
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
export const WAVE_ICON = '[data-vivarcdi-wave-icon]';
export const PAGE_TITLE = 'VivArcDi Settings';

const ICON_ATTRIBUTE = 'data-vivarcdi-wave-icon';
const POSITION_PREF = 'vivaldi.tabs.bar.position';
const PANEL_BAR_POSITION = 'top';
const FRAME_MS = 50;
const NEAR = 2;
const MAX_GAP = 16;
const ALIVE = 1;
const HOVER_WAIT_MS = 2_000;
const HOVER_POLL_MS = 100;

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

async function hoverUntilUnderPointer(driver: Driver, css: string): Promise<void> {
  const hovered = `document.querySelector(${quoteForJavaScriptSource(css)})?.matches(':hover') === true`;
  const deadline = Date.now() + HOVER_WAIT_MS;
  await driver.hover(css);
  while (!(await driver.evaluate<boolean>(hovered))) {
    if (Date.now() > deadline) {
      throw new Error(`${css} did not get the pointer within ${HOVER_WAIT_MS} ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, HOVER_POLL_MS));
    await driver.hover(css);
  }
}

/**
 * Opens the caret, checks where the popover is, chooses a wave and waits for the button and the body to follow.
 *
 * @param driver The lab driver.
 * @param wave The wave id to choose.
 * @param log Records each click, when given.
 */
export async function applyWaveFromCaret(driver: Driver, wave: string, log?: GestureLog): Promise<void> {
  await driver.waitForElement(SETTINGS_CARET);
  await log?.before('click caret', SETTINGS_CARET);
  await driver.click(SETTINGS_CARET);
  await driver.waitForElement(WAVE_POPOVER);
  await expectPopoverPlace(driver);
  await log?.before('click wave row', waveRow(wave));
  await hoverUntilUnderPointer(driver, waveRow(wave));
  await driver.click(waveRow(wave));
  if (await driver.exists(WAVE_CONFIRM)) {
    await log?.before('click confirm', WAVE_CONFIRM);
    await driver.click(WAVE_CONFIRM);
  }
  await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(wave)}`);
  await expectIcon(driver, wave);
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
