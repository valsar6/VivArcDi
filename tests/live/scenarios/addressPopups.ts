import type { Driver } from '../../../scripts/live/Driver.js';
import { GROUP, SITE_BUTTON, SITE_INFO_POPUP, TAB_BAR_FIELD, waitForButtons } from './addressActions.js';
import { SETTLE_MS, TOLERANCE } from './column.js';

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

export const PLACEMENTS: Placement[] = ['left'];
export const ANY_POPUP = `${TAB_BAR_FIELD} .button-popup`;
export const BOOKMARK_BUTTON = `${TAB_BAR_FIELD} .BookmarkButton .BookmarkButton-Button`;

const POPUP_WAIT_MS = 3000;
const RETRY_AFTER_MS = 500;
const FRAME_MS = 50;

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
      if (style.visibility === 'hidden' || Number(style.opacity) === 0 || style.display === 'none') {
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
 * Opens the site info popup with a click on the site-controls button of ours.
 *
 * @param driver The lab driver.
 * @throws {Error} When no popup appears.
 */
export async function openSiteInfo(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site controls button cannot be clicked');
  await driver.click(`${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`);
  if (!(await waitForPopup(driver, `${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`))) {
    const expanded = await driver.evaluate<string | null>(`document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} .SiteInfoButton button`)})?.getAttribute('aria-expanded') ?? null`);
    throw new Error(`the site info popup did not open after a click on the site controls button; aria-expanded of the native button is ${JSON.stringify(expanded)}`);
  }
}

/**
 * Opens the bookmark popup with the pointer sequence on the native button; when the first sequence shows
 * nothing it runs once more after a pause.
 *
 * @param driver The lab driver.
 * @throws {Error} When no popup appears after the second sequence.
 */
export async function openBookmark(driver: Driver): Promise<void> {
  await driver.waitForElement(BOOKMARK_BUTTON);
  if (!(await driver.evaluate<boolean>(NATIVE_CLICK(BOOKMARK_BUTTON)))) {
    throw new Error('the native bookmark button is not in the address field of the tab bar');
  }
  if (await waitForPopup(driver, ANY_POPUP)) {
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
  await driver.evaluate(NATIVE_CLICK(BOOKMARK_BUTTON));
  if (!(await waitForPopup(driver, ANY_POPUP))) {
    throw new Error('the bookmark popup did not open after two pointer sequences on the native bookmark button');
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
 * Runs a check in a sidebar placement. Until the placements are measured it runs the check on the left
 * sidebar whatever the placement, and puts the placement in every error.
 *
 * @param driver The lab driver.
 * @param placement Where the sidebar is.
 * @param check What to look at.
 * @throws {Error} With the placement in front of the message.
 */
export async function inPlacement(driver: Driver, placement: Placement, check: () => Promise<void>): Promise<void> {
  void driver;
  try {
    await check();
  } catch (error) {
    throw new Error(`[${placement}] ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}
