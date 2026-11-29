import type { Driver } from '../../../scripts/live/Driver.js';
import { activeUrl, GROUP, navigate, SITE_BUTTON, SITE_INFO_POPUP, TAB_BAR_FIELD, waitForButtons } from './addressActions.js';
import { getPref, NARROW_PREF, setPref, WIDTH_PREF } from './compactBar.js';
import { column, SETTLE_MS, TOLERANCE } from './column.js';
import { BREAKING_WAVE, Toolbars, WAVE_ATTRIBUTE } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

export type Placement = 'left' | 'right' | 'compact';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Sidebar {
  column: Rect;
  strip: Rect;
  bar: Rect;
}

export const PLACEMENTS: Placement[] = ['left', 'right', 'compact'];
export const HAS_BOOKMARK_POPUP: Readonly<Record<Placement, boolean>> = { left: true, right: true, compact: false };
export const ANY_POPUP = `${TAB_BAR_FIELD} .button-popup`;
export const BOOKMARK_BUTTON = `${TAB_BAR_FIELD} .BookmarkButton .BookmarkButton-Button button`;

const POPUP_WAIT_MS = 3000;
const RETRY_AFTER_MS = 500;
const LATE_POPUP_MS = 1500;
const BOOKMARK_PAGE = 'https://example.com/';
const FRAME_MS = 50;
const LOAD_WAIT_MS = 10_000;
const POSITION_PREF = 'vivaldi.tabs.bar.position';
const POSITION_LEFT = 'left';
const POSITION_RIGHT = 'right';
const COMPACT_WIDTH = 48;
const COMPACT_WAVE = 'breaking-wave';
const COMPACT_LISTS: ToolbarLists = { before: ['Spacer', 'AddressField'], after: BREAKING_WAVE.after };

const NATIVE_CLICK = (css: string): string => `(() => {
  const button = document.querySelector(${JSON.stringify(css)});
  if (!button) return false;
  const box = button.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  button.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1, isPrimary: true }));
  button.dispatchEvent(new MouseEvent('mousedown', init));
  button.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1, isPrimary: true }));
  button.dispatchEvent(new MouseEvent('mouseup', init));
  button.dispatchEvent(new MouseEvent('click', init));
  return true;
})()`;

/**
 * @param driver The lab driver.
 * @param css Selector of one element.
 * @returns Its rectangle in the window.
 * @throws {Error} When nothing matches.
 */
export async function rectOf(driver: Driver, css: string): Promise<Rect> {
  const rect = await driver.evaluate<Rect | null>(`(() => {
    const element = document.querySelector(${JSON.stringify(css)});
    if (!element) return null;
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  })()`);
  if (!rect) {
    throw new Error(`${css} is not in the DOM`);
  }
  return rect;
}

/**
 * @param driver The lab driver.
 * @returns The rectangles of the tab list column, of the tab strip and of the tab bar.
 */
export async function sidebarRects(driver: Driver): Promise<Sidebar> {
  return {
    column: await rectOf(driver, driver.selector('tabsContainer')),
    strip: await rectOf(driver, driver.selector('tabStrip')),
    bar: await rectOf(driver, driver.selector('tabBar')),
  };
}

/**
 * @param before The rectangles before.
 * @param after The rectangles after.
 * @returns What moved, one line per rectangle, empty when all are equal within the tolerance.
 */
export function movedRects(before: Sidebar, after: Sidebar): string[] {
  const edges: Array<keyof Rect> = ['left', 'top', 'right', 'bottom'];
  return (Object.keys(before) as Array<keyof Sidebar>).flatMap((name) =>
    edges.some((edge) => Math.abs(before[name][edge] - after[name][edge]) > TOLERANCE)
      ? [`the ${name} moved from ${JSON.stringify(before[name])} to ${JSON.stringify(after[name])}`]
      : [],
  );
}

/**
 * @param popup The popup rectangle.
 * @param column The tab list column rectangle.
 * @param placement Where the sidebar is.
 * @returns Whether the popup goes past the edge of the sidebar that faces the page.
 */
export function reachesPage(popup: Rect, column: Rect, placement: Placement): boolean {
  return placement === 'right' ? popup.left < column.left : popup.right > column.right;
}

/**
 * Tells whether a popup can be seen: it has a size, no ancestor hides it, and the element at its centre is
 * the popup or one of its children.
 *
 * @param driver The lab driver.
 * @param css Selector of the popup.
 * @returns Why it cannot be seen, or null when it can.
 */
export async function hiddenReason(driver: Driver, css: string): Promise<string | null> {
  return driver.evaluate<string | null>(`(() => {
    const popup = document.querySelector(${JSON.stringify(css)});
    if (!popup) return 'the popup is not in the DOM';
    const box = popup.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return 'the popup has no size: ' + Math.round(box.width) + 'x' + Math.round(box.height);
    for (let node = popup; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      const own = node === popup;
      if ((own && style.visibility === 'hidden') || Number(style.opacity) === 0 || style.display === 'none') {
        return 'the popup is hidden by ' + (node.className || node.tagName) + ' (visibility ' + style.visibility + ', opacity ' + style.opacity + ')';
      }
    }
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !popup.contains(hit)) return 'the centre of the popup (' + Math.round(x) + ',' + Math.round(y) + ') shows ' + (hit ? (hit.className || hit.tagName) : 'nothing') + ', so a clip hides it';
    return null;
  })()`);
}

async function waitForPopup(driver: Driver, css: string): Promise<boolean> {
  try {
    await driver.waitFor(`document.querySelector(${JSON.stringify(css)})`, POPUP_WAIT_MS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Puts the pointer on a narrow tab bar, which makes it expand on hover, and waits until it has
 * widened. Does nothing when the bar is not narrow.
 *
 * @param driver The lab driver.
 */
export async function hoverNarrowBar(driver: Driver): Promise<void> {
  const bar = driver.selector('tabBar');
  const narrow = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(bar)}).classList.contains('narrow')`);
  if (narrow) {
    await driver.hover(bar);
    await driver.waitFor(`!document.querySelector(${JSON.stringify(bar)}).classList.contains('narrow')`);
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  }
}

/**
 * Opens the site info popup with a real click on the site-controls button of ours. In a narrow bar the
 * pointer first goes onto the bar, which expands and moves the button, as it does for a person.
 *
 * @param driver The lab driver.
 * @throws {Error} When no popup appears.
 */
export async function openSiteInfo(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site controls button cannot be clicked');
  await hoverNarrowBar(driver);
  const ours = `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`;
  const deadline = Date.now() + POPUP_WAIT_MS;
  while (Date.now() < deadline) {
    const still = await driver.evaluate<boolean>(`new Promise((resolve) => {
      const read = () => JSON.stringify(document.querySelector(${JSON.stringify(ours)}).getBoundingClientRect());
      const first = read();
      requestAnimationFrame(() => setTimeout(() => resolve(read() === first), ${FRAME_MS}));
    })`);
    if (still) {
      break;
    }
  }
  await driver.click(ours);
  if (!(await waitForPopup(driver, `${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`))) {
    const expanded = await driver.evaluate<string | null>(`document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} .SiteInfoButton button`)})?.getAttribute('aria-expanded') ?? null`);
    throw new Error(`the site info popup did not open after a click on the site controls button; aria-expanded of the native button is ${JSON.stringify(expanded)}`);
  }
}

async function waitForLoad(driver: Driver): Promise<void> {
  const deadline = Date.now() + LOAD_WAIT_MS;
  while (Date.now() < deadline) {
    const status = await driver.evaluate<string>(`new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab.status || '')))`);
    if (status === 'complete') {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
  }
}

async function bookmarkSeen(driver: Driver): Promise<string> {
  const state = await driver.evaluate<string>(`(() => {
    const button = document.querySelector(${JSON.stringify(BOOKMARK_BUTTON)});
    return button ? 'aria-expanded ' + JSON.stringify(button.getAttribute('aria-expanded')) : 'the native bookmark button is gone';
  })()`);
  return `${state}, active page ${await activeUrl(driver)}`;
}

async function popupOrExpanded(driver: Driver): Promise<boolean> {
  const expression = `document.querySelector(${JSON.stringify(ANY_POPUP)}) || document.querySelector(${JSON.stringify(BOOKMARK_BUTTON)})?.getAttribute('aria-expanded') === 'true'`;
  try {
    await driver.waitFor(expression, LATE_POPUP_MS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the bookmark popup with the pointer sequence on the native button, on a page loaded from the
 * network because the button is not drawn on file pages. When the first sequence shows nothing it waits
 * for a late popup and sends the second sequence only if the popup is absent and aria-expanded is not true.
 *
 * @param driver The lab driver.
 * @throws {Error} When no popup appears, with what was seen.
 */
export async function openBookmark(driver: Driver): Promise<void> {
  if ((await activeUrl(driver)) !== BOOKMARK_PAGE) {
    await navigate(driver, BOOKMARK_PAGE);
    await waitForLoad(driver);
  }
  await driver.waitForElement(BOOKMARK_BUTTON);
  if (!(await driver.evaluate<boolean>(NATIVE_CLICK(BOOKMARK_BUTTON)))) {
    throw new Error('the native bookmark button is not in the address field of the tab bar');
  }
  if (await waitForPopup(driver, ANY_POPUP)) {
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
  if (await popupOrExpanded(driver)) {
    if (await waitForPopup(driver, ANY_POPUP)) {
      return;
    }
    throw new Error(`the bookmark button looks open (${await bookmarkSeen(driver)}) but no popup is in the address field`);
  }
  await driver.evaluate(NATIVE_CLICK(BOOKMARK_BUTTON));
  if (!(await waitForPopup(driver, ANY_POPUP))) {
    throw new Error(`the bookmark popup did not open after two pointer sequences on the native bookmark button; ${await bookmarkSeen(driver)}`);
  }
}

/**
 * Closes the open popup with Escape and waits until none is left in the address field.
 *
 * @param driver The lab driver.
 */
export async function closePopup(driver: Driver): Promise<void> {
  await driver.press('Escape').catch(() => undefined);
  await driver.waitFor(`!document.querySelector(${JSON.stringify(ANY_POPUP)})`, POPUP_WAIT_MS).catch(() => undefined);
}

/**
 * Waits for the popup to be gone and for the layout to settle.
 *
 * @param driver The lab driver.
 */
export async function settle(driver: Driver): Promise<void> {
  await driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, ${FRAME_MS})))`);
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS / 5));
}

/**
 * Scrolls the tab list column to an offset and reads where it stopped.
 *
 * @param driver The lab driver.
 * @param offset Wanted scrollTop in pixels.
 * @returns The scrollTop reached.
 * @throws {Error} When the list does not overflow or does not reach the offset.
 */
export async function scrollColumn(driver: Driver, offset: number): Promise<number> {
  const result = await driver.evaluate<{ scrollHeight: number; clientHeight: number; overflowY: string; top: number }>(`(() => {
    const box = document.querySelector(${column(driver)});
    box.scrollTop = ${offset};
    return { scrollHeight: box.scrollHeight, clientHeight: box.clientHeight, overflowY: getComputedStyle(box).overflowY, top: box.scrollTop };
  })()`);
  if (result.scrollHeight <= result.clientHeight + TOLERANCE) {
    throw new Error(`the tab list does not overflow: ${result.scrollHeight} high in ${result.clientHeight}`);
  }
  if (Math.abs(result.top - offset) > TOLERANCE) {
    throw new Error(`the tab list did not scroll to ${offset}, it reads ${result.top} (overflow-y ${result.overflowY}, ${result.scrollHeight} high in ${result.clientHeight})`);
  }
  return result.top;
}

async function applyPosition(driver: Driver, position: string): Promise<void> {
  await setPref(driver, POSITION_PREF, position);
  await driver.waitFor(`document.querySelector(${JSON.stringify(driver.selector('tabsContainer'))})?.classList.contains(${JSON.stringify(position)})`);
}

async function inCompact(driver: Driver, check: () => Promise<void>): Promise<void> {
  const toolbars = new Toolbars(driver);
  const narrow = await getPref<boolean>(driver, NARROW_PREF);
  const width = await getPref<number>(driver, WIDTH_PREF);
  try {
    await toolbars.choose(COMPACT_WAVE);
    await toolbars.write(COMPACT_LISTS);
    await driver.waitFor(`document.body.getAttribute(${JSON.stringify(WAVE_ATTRIBUTE)}) === ${JSON.stringify(COMPACT_WAVE)}`);
    await setPref(driver, NARROW_PREF, true);
    await setPref(driver, WIDTH_PREF, COMPACT_WIDTH);
    await driver.waitFor(`document.querySelector(${JSON.stringify(driver.selector('tabBar'))}).getBoundingClientRect().width <= ${COMPACT_WIDTH}`);
    await driver.waitForElement(`${TAB_BAR_FIELD} ${GROUP}`);
    await check();
  } finally {
    await setPref(driver, NARROW_PREF, narrow);
    await setPref(driver, WIDTH_PREF, width);
  }
}

/**
 * Runs a check in a sidebar placement and puts the preferences back: the tab bar on the left, on the
 * right, or the compact Breaking wave in a bar 48 px wide that opens on hover. The placement is in every
 * error.
 *
 * @param driver The lab driver.
 * @param placement Where the sidebar is.
 * @param check What to look at.
 * @throws {Error} With the placement in front of the message.
 */
export async function inPlacement(driver: Driver, placement: Placement, check: () => Promise<void>): Promise<void> {
  const original = await getPref<string>(driver, POSITION_PREF);
  try {
    if (placement === 'right') {
      await applyPosition(driver, POSITION_RIGHT);
    } else {
      await applyPosition(driver, POSITION_LEFT);
    }
    await (placement === 'compact' ? inCompact(driver, check) : check());
  } catch (error) {
    throw new Error(`[${placement}] ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  } finally {
    await setPref(driver, POSITION_PREF, original);
  }
}
