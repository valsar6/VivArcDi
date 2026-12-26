import type { Driver } from '../../../scripts/live/Driver.js';
import { ARCHIVE_FOOTER_ATTRIBUTE } from '../../../src/modules/today/ArchivePanelView.js';
import { LIBRARY_FOOTER_ATTRIBUTE } from '../../../src/modules/singlecolumn/LibraryButton.js';
import { WAVE_COMPACT_ATTRIBUTE } from '../../../src/modules/toolbarwaves/CompactWaveMark.js';
import { BREAKING_WAVE, Toolbars, WAVE_ATTRIBUTE } from './toolbar.js';
import { settleLayout } from './waits.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const WAVE = 'breaking-wave';
export const WIDTH_PREF = 'vivaldi.tabs.bar.width';
export const NARROW_PREF = 'vivaldi.tabs.bar.expand_on_hover';
export const SHOW_NAME_PREF = 'vivaldi.workspaces.button.show_name';
export const MIN_BUTTON = 24;
export const MAX_BUTTON = 36;
const ROW_TOLERANCE = 2;
const PREF_WAIT_MS = 5000;
const SETTLE_STEP_MS = 40;
const SETTLE_LIMIT_MS = 2000;
const EDGE_OFFSET = 2;
const SAME_WIDTH = 0.5;
export const BOTTOM_FOOTER = `:is([${ARCHIVE_FOOTER_ATTRIBUTE}], [${LIBRARY_FOOTER_ATTRIBUTE}])`;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Layout {
  archive: Box | null;
  workspace: Box | null;
  newTab: Box | null;
  toolbar: Box | null;
  bar: Box | null;
}

export interface ButtonLabels {
  title: string | null;
  label: string | null;
  name: string;
}

export interface Labels {
  archive: ButtonLabels | null;
  workspace: ButtonLabels | null;
  newTab: ButtonLabels | null;
}

export type Arrangement = 'row' | 'column' | 'scattered';

const right = (box: Box): number => box.x + box.width;
const bottom = (box: Box): number => box.y + box.height;
const middle = (box: Box): number => box.y + box.height / 2;
export const describe = (box: Box | null): string => (box ? `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)}` : 'absent');

/**
 * @param layout What the tab bar shows.
 * @returns A line with the boxes of the three buttons.
 */
export function describeButtons(layout: Layout): string {
  return `archive ${describe(layout.archive)}, workspace ${describe(layout.workspace)}, new tab ${describe(layout.newTab)}`;
}

/**
 * @param layout What the tab bar shows.
 * @returns The three buttons in the order of the compact row, or why they are not all there.
 */
export function buttonsOf(layout: Layout): Box[] {
  const { archive, workspace, newTab } = layout;
  if (!archive || !workspace || !newTab) {
    throw new Error(`a button is missing: archive ${describe(archive)}, workspace ${describe(workspace)}, new tab ${describe(newTab)}`);
  }
  return [archive, workspace, newTab];
}

/**
 * @param layout What the tab bar shows.
 * @returns How the three buttons are placed: left to right on one line, top to bottom, or neither.
 */
export function arrangementOf(layout: Layout): Arrangement {
  const buttons = buttonsOf(layout);
  const first = buttons[0] as Box;
  const sameLine = buttons.every((box) => Math.abs(middle(box) - middle(first)) <= ROW_TOLERANCE);
  const leftToRight = buttons.every((box, index) => index === 0 || right(buttons[index - 1] as Box) <= box.x + 1);
  const topToBottom = buttons.every((box, index) => index === 0 || bottom(buttons[index - 1] as Box) <= box.y + 1);
  const overlapping = buttons.every((box) => box.x < right(first) && first.x < right(box));
  if (sameLine && leftToRight) {
    return 'row';
  }
  return topToBottom && overlapping ? 'column' : 'scattered';
}

/**
 * @param layout What the tab bar shows.
 * @returns What keeps the three buttons from being inside the bar.
 */
export function outsideTheBar(layout: Layout): string[] {
  const { bar } = layout;
  if (!bar) {
    return ['the tab bar is not in the DOM'];
  }
  const names = ['archive', 'workspace', 'new tab'];
  return buttonsOf(layout).flatMap((box, index) =>
    box.x >= bar.x - 1 && right(box) <= right(bar) + 1 && box.y >= bar.y - 1 && bottom(box) <= bottom(bar) + 1
      ? []
      : [`the ${names[index]} button (${describe(box)}) is outside the bar (${describe(bar)})`],
  );
}

const LAYOUT = (driver: Driver): string => `(() => {
  const box = (css) => {
    const element = document.querySelector(css);
    if (!element) return null;
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  };
  return {
    archive: box(${JSON.stringify(`${BOTTOM_FOOTER} button`)}),
    workspace: box(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('workspaceMenuButton')}`)}),
    newTab: box(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('newTabButton')} button`)}),
    toolbar: box(${JSON.stringify(driver.selector('toolbarAfter'))}),
    bar: box(${JSON.stringify(driver.selector('tabBar'))}),
  };
})()`;

const SETTLED = (driver: Driver): string => `(() => {
  const row = [document.querySelector(${JSON.stringify(driver.selector('toolbarAfter'))}), document.querySelector(${JSON.stringify(BOTTOM_FOOTER)})].filter((element) => element !== null);
  const moving = document.getAnimations().some((animation) =>
    animation.constructor.name === 'CSSTransition' &&
    animation.playState === 'running' &&
    animation.effect !== null &&
    animation.effect.target !== null &&
    row.some((element) => element.contains(animation.effect.target)));
  if (moving) return 'moving';
  const box = (css) => {
    const element = document.querySelector(css);
    if (!element) return 'absent';
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height].map((value) => Math.round(value * 10) / 10).join(',');
  };
  return [
    box(${JSON.stringify(`${BOTTOM_FOOTER} button`)}),
    box(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('workspaceMenuButton')}`)}),
    box(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('newTabButton')} button`)}),
  ].join(' ');
})()`;

const LABELS = (driver: Driver): string => `(() => {
  const read = (css) => {
    const element = document.querySelector(css);
    if (!element) return null;
    const title = element.getAttribute('title');
    const label = element.getAttribute('aria-label');
    return { title, label, name: label || title || element.textContent.trim() };
  };
  return {
    archive: read(${JSON.stringify(`${BOTTOM_FOOTER} button`)}),
    workspace: read(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('workspaceMenuButton')}`)}),
    newTab: read(${JSON.stringify(`${driver.selector('toolbarAfter')} ${driver.selector('newTabButton')} button`)}),
  };
})()`;

/**
 * The lab Vivaldi with the Breaking wave chosen through the service, and what the compact bottom bar shows.
 */
export class CompactBar {
  #driver: Driver;

  /**
   * @param driver The lab driver.
   */
  constructor(driver: Driver) {
    this.#driver = driver;
  }

  /**
   * Chooses the Breaking wave, waits until the compact form is on, which comes a frame after the buttons, runs
   * the body, then puts the original lists back.
   *
   * @param driver The lab driver.
   * @param body What the scenario checks while the wave is chosen.
   */
  public static async run(driver: Driver, body: (bar: CompactBar) => Promise<void>): Promise<void> {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      await toolbars.choose(WAVE);
      await toolbars.waitFor(BREAKING_WAVE);
      await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(WAVE)}`);
      await driver.waitForElement(BOTTOM_FOOTER);
      await driver.waitForElement(`body[${WAVE_COMPACT_ATTRIBUTE}]`);
      await body(new CompactBar(driver));
    } finally {
      await toolbars.restore(original);
    }
  }

  private async settle(): Promise<void> {
    const deadline = Date.now() + SETTLE_LIMIT_MS;
    let previous: string | null = null;
    while (Date.now() < deadline) {
      const state = await this.#driver.evaluate<string>(SETTLED(this.#driver));
      if (state !== 'moving' && state === previous) {
        return;
      }
      previous = state;
      await new Promise((resolve) => setTimeout(resolve, SETTLE_STEP_MS));
    }
    await this.#driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
  }

  /**
   * @returns The boxes of the three buttons, the after-toolbar and the tab bar, once the row is at rest.
   */
  public async layout(): Promise<Layout> {
    await this.settle();
    return this.#driver.evaluate<Layout>(LAYOUT(this.#driver));
  }

  /**
   * @returns The title and accessible name of the three buttons.
   */
  public async labels(): Promise<Labels> {
    return this.#driver.evaluate<Labels>(LABELS(this.#driver));
  }

  /**
   * Fails unless the three buttons share one line, left to right, in the order archive, workspace, new tab.
   */
  public async expectOneRow(): Promise<void> {
    const layout = await this.layout();
    const arrangement = arrangementOf(layout);
    if (arrangement !== 'row') {
      throw new Error(`the archive, workspace and new-tab buttons are not on one row (${arrangement}): ${describeButtons(layout)}`);
    }
  }

  /**
   * Fails when a label of the workspace button is shown or its icon is not.
   */
  public async expectOnlyTheIcon(): Promise<void> {
    const shown = await this.#driver.evaluate<{ label: string[]; icon: boolean }>(`(() => {
      const button = document.querySelector(${JSON.stringify(`${this.#driver.selector('toolbarAfter')} ${this.#driver.selector('workspaceMenuButton')}`)});
      const visible = (element) => {
        const { width, height } = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return width > 0 && height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
      };
      const label = [...button.querySelectorAll('.button-title')].filter(visible).map((element) => element.textContent.trim());
      const icon = button.querySelector('.button-icon');
      return { label, icon: icon !== null && visible(icon) };
    })()`);
    if (shown.label.length > 0) {
      throw new Error(`the workspace button shows its label ${JSON.stringify(shown.label)}`);
    }
    if (!shown.icon) {
      throw new Error('the workspace button shows no icon');
    }
  }

  /**
   * Waits until an expression about the page is truthy.
   *
   * @param expression JavaScript source.
   */
  public async waitFor(expression: string): Promise<void> {
    await this.#driver.waitFor(expression);
  }
}

/**
 * @param driver The lab driver.
 * @param path Preference path.
 * @returns The stored value.
 */
export async function getPref<T>(driver: Driver, path: string): Promise<T> {
  return driver.evaluate<T>(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(path)}, (result) => resolve(result.value)))`);
}

/**
 * @param driver The lab driver.
 * @param path Preference path.
 * @param value The value to store; the scenario puts the original back.
 */
export async function setPref(driver: Driver, path: string, value: boolean | number | string): Promise<void> {
  await driver.evaluate(`(() => { vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(path)}, value: JSON.parse(${quoteForJavaScriptSource(JSON.stringify(value))}) }); return true; })()`);
}

/**
 * Drags the edge of the tab bar to a width, as a person does, and waits for the bar to follow.
 *
 * @param driver The lab driver.
 * @param width The wanted width in pixels; Vivaldi may stop at its own limits.
 * @returns The width the bar has afterwards.
 */
export async function dragBarTo(driver: Driver, width: number): Promise<number> {
  const bar = driver.selector('tabBar');
  const edge = `${bar} .SlideBar`;
  await driver.evaluate(`(() => {
    const box = document.querySelector(${JSON.stringify(bar)}).getBoundingClientRect();
    const target = document.createElement('div');
    target.setAttribute('data-live-drag-target', '');
    target.style.cssText = 'position:fixed;width:2px;height:2px;pointer-events:none;left:' + (box.x + ${width - EDGE_OFFSET}) + 'px;top:' + (box.y + box.height / 2) + 'px';
    document.body.append(target);
    return true;
  })()`);
  try {
    await driver.drag(edge, '[data-live-drag-target]');
    await settleLayout(driver);
  } finally {
    await driver.evaluate(`document.querySelectorAll('[data-live-drag-target]').forEach((target) => target.remove())`);
  }
  return barWidth(driver);
}

async function restoreBarWidth(driver: Driver, pref: number, width: number): Promise<void> {
  try {
    if (Math.abs((await barWidth(driver)) - width) > SAME_WIDTH) {
      await dragBarTo(driver, Math.round(width));
    }
  } finally {
    await setPref(driver, WIDTH_PREF, pref);
  }
  const now = await barWidth(driver);
  const stored = await getPref<number>(driver, WIDTH_PREF);
  if (Math.abs(now - width) > SAME_WIDTH || stored !== pref) {
    throw new Error(`the tab bar is ${Math.round(now)} px wide with a width preference of ${stored} after the scenario, it was ${width} px with ${pref} before`);
  }
}

/**
 * Runs a check that may change the width of the tab bar, then gives the bar back exactly the width and the
 * width preference it had before. A drag stores a width a few pixels off the one it draws, and Vivaldi applies
 * a stored width only at the next layout, for example when the bar moves back to the left: so the bar is
 * dragged back to its width, then the preference is written back.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 * @throws {Error} When the bar does not get its width and preference back after a check that passed; after a
 *   failed check the error of the check is kept and the width is only noted.
 */
export async function keepingBarWidth(driver: Driver, check: () => Promise<void>): Promise<void> {
  const pref = await getPref<number>(driver, WIDTH_PREF);
  const width = await barWidth(driver);
  let passed = false;
  try {
    await check();
    passed = true;
  } finally {
    const restoring = restoreBarWidth(driver, pref, width);
    await (passed ? restoring : restoring.catch((error: unknown) => driver.note(`could not restore the tab bar width: ${String(error)}`)));
  }
}

/**
 * @param driver The lab driver.
 * @returns The width of the tab bar now.
 */
export async function barWidth(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`document.querySelector(${JSON.stringify(driver.selector('tabBar'))}).getBoundingClientRect().width`);
}

/**
 * Stores a preference, waits until Vivaldi reads it back, then lets two frames draw.
 *
 * @param driver The lab driver.
 * @param path Preference path.
 * @param value The value to store; the scenario puts the original back.
 */
export async function applyPref(driver: Driver, path: string, value: boolean): Promise<void> {
  await setPref(driver, path, value);
  const deadline = Date.now() + PREF_WAIT_MS;
  while ((await getPref<boolean>(driver, path)) !== value) {
    if (Date.now() > deadline) {
      throw new Error(`Vivaldi did not store ${path} as ${value}`);
    }
    await new Promise((resolve) => setTimeout(resolve, SETTLE_STEP_MS));
  }
  await driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
}
