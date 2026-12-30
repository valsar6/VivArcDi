import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { activeUrl, COPY_BUTTON, GROUP, navigate, SITE_BUTTON, TAB_BAR_FIELD } from './addressActions.js';
import { closeBy } from './closeOutcome.js';
import type { CloseOutcome, StayedOpen } from './closeOutcome.js';
import { keepingToolbars, waitForGroup } from './keepToolbars.js';
import { classifyHidden, popupFactsSource } from './popupVisibility.js';
import type { PopupFacts } from './popupVisibility.js';
import { getPref, NARROW_PREF, setPref, WIDTH_PREF } from './compactBar.js';
import { column, openTabs, TOLERANCE } from './column.js';
import { BREAKING_WAVE, Toolbars, WAVE_ATTRIBUTE } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { settleLayout } from './waits.js';
import { diagTabs } from './diagState.js';

export type Placement = 'left' | 'right' | 'top' | 'bottom' | 'compact';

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
export const HAS_BOOKMARK_POPUP: Readonly<Record<Placement, boolean>> = { left: true, right: true, top: false, bottom: false, compact: false };
export interface ScrollState {
  scrollTop: number;
  scrollLeft: number;
  scrollbar: number;
}

export interface FloatingMarks {
  attribute: number;
  properties: number;
  style: string;
}

export interface PopupPlace {
  popup: Rect;
  wrapper: Rect;
}

export const ANY_POPUP = `${TAB_BAR_FIELD} .button-popup`;
export const BOOKMARK_BUTTON = `${TAB_BAR_FIELD} .BookmarkButton .BookmarkButton-Button button`;

const POPUP_WAIT_MS = 3000;
const RETRY_AFTER_MS = 500;
const LATE_POPUP_MS = 1500;
export const BOOKMARK_PAGE = 'https://example.com/';
const FRAME_MS = 50;
const LOAD_WAIT_MS = 10_000;
const POSITION_PREF = 'vivaldi.tabs.bar.position';
const POSITION_LEFT = 'left';
const COMPACT_WIDTH = 48;
const PAGE_AREA = '#webview-container';
const NEUTRAL_AREA = '.toolbar-addressbar';
const POINTER_ATTEMPTS = 5;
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
 * @param driver The lab driver.
 * @returns The scrollTop, the scrollLeft and the scrollbar width of the tab list column.
 */
export async function scrollState(driver: Driver): Promise<ScrollState> {
  return driver.evaluate<ScrollState>(`(() => {
    const box = document.querySelector(${column(driver)});
    return { scrollTop: box.scrollTop, scrollLeft: box.scrollLeft, scrollbar: box.offsetWidth - box.clientWidth };
  })()`);
}

/**
 * @param before The scroll state before.
 * @param after The scroll state after.
 * @returns What differs, one entry per reading, empty when all are equal within the tolerance.
 */
export function scrollDiffers(before: ScrollState, after: ScrollState): string[] {
  return (Object.keys(before) as Array<keyof ScrollState>).flatMap((name) =>
    Math.abs(before[name] - after[name]) > TOLERANCE ? [`${name} was ${before[name]} and is ${after[name]}`] : [],
  );
}

/**
 * Takes 25 points on a 5 by 5 grid inside the open popup, inset by the largest corner radius plus 2 px so that
 * the corner points stay inside the rounded corners, and counts those where the
 * element at the point is the popup or one of its descendants. Points covered by the close button of the popup
 * window are left out of both counts.
 *
 * @param driver The lab driver.
 * @returns The hits and the total.
 */
export async function popupGrid(driver: Driver): Promise<{ hits: number; total: number }> {
  return driver.evaluate<{ hits: number; total: number }>(`(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    if (!popup) return { hits: 0, total: 0 };
    const box = popup.getBoundingClientRect();
    const steps = 5;
    const style = getComputedStyle(popup);
    const radii = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((corner) => parseFloat(style['border' + corner + 'Radius']) || 0);
    const inset = Math.ceil(Math.max(...radii)) + 2;
    let hits = 0;
    let total = 0;
    for (let row = 0; row < steps; row++) {
      for (let col = 0; col < steps; col++) {
        const x = box.left + inset + ((box.width - 2 * inset) * col) / (steps - 1);
        const y = box.top + inset + ((box.height - 2 * inset) * row) / (steps - 1);
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('[data-vivarcdi-popup-close]')) continue;
        total++;
        if (hit && popup.contains(hit)) hits++;
      }
    }
    return { hits, total };
  })()`);
}

/**
 * @param driver The lab driver.
 * @returns The computed position of the open popup, or an empty string when none is open.
 */
export async function popupPosition(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    return popup ? getComputedStyle(popup).position : '';
  })()`);
}

/**
 * @param driver The lab driver.
 * @returns Why the open popup does not float above the page (a point of the grid that misses it, or a
 *   position other than fixed), or null when it does.
 */
export async function floatReason(driver: Driver): Promise<string | null> {
  const grid = await popupGrid(driver);
  if (grid.total === 0 || grid.hits !== grid.total) {
    return `only ${grid.hits} of ${grid.total} points of the popup hit the popup: a clip or another element covers it`;
  }
  const position = await popupPosition(driver);
  return position === 'fixed' ? null : `the popup has position ${JSON.stringify(position)}, not fixed`;
}

/**
 * @param driver The lab driver.
 * @returns The rectangles of the open popup and of its button wrapper (its parent element).
 * @throws {Error} When no popup is open.
 */
export async function popupPlace(driver: Driver): Promise<PopupPlace> {
  const place = await driver.evaluate<PopupPlace | null>(`(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    if (!popup || !popup.parentElement) return null;
    const read = (element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    return { popup: read(popup), wrapper: read(popup.parentElement) };
  })()`);
  if (!place) {
    throw new Error('no popup with a wrapper is in the address field');
  }
  return place;
}

/**
 * Counts what the floating popup leaves on the page.
 *
 * @param driver The lab driver.
 * @returns The elements with the floating attribute, the elements with a popup property in their style
 *   attribute, and the style attribute of the tab list column.
 */
export async function floatingMarks(driver: Driver): Promise<FloatingMarks> {
  return driver.evaluate<FloatingMarks>(`(() => {
    const styled = Array.from(document.querySelectorAll('[style*="--vivarcdi-popup-"]'));
    return {
      attribute: document.querySelectorAll('[data-vivarcdi-floating]').length,
      properties: styled.length,
      style: document.querySelector(${column(driver)}).getAttribute('style') ?? '',
    };
  })()`);
}

/**
 * Opens 40 tabs so the tab list overflows, runs the check and closes them again.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 */
export async function withLongList(driver: Driver, check: () => Promise<void>): Promise<void> {
  await openTabs(driver);
  try {
    await check();
  } finally {
    await driver.evaluate(`(async () => {
      const tabs = await chrome.tabs.query({ currentWindow: true, url: 'about:blank*' });
      await chrome.tabs.remove(tabs.map((tab) => tab.id));
      return true;
    })()`);
  }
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
 * Tells whether a popup can be seen: it has a size, no ancestor hides it, its centre is inside the window, and
 * the element at its centre is the popup or one of its children.
 *
 * @param driver The lab driver.
 * @param css Selector of the popup.
 * @returns Why it cannot be seen, or null when it can.
 */
export async function hiddenReason(driver: Driver, css: string): Promise<string | null> {
  return classifyHidden(await driver.evaluate<PopupFacts>(popupFactsSource(css)));
}

async function waitForPopup(driver: Driver, css: string): Promise<boolean> {
  try {
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(css)})`, POPUP_WAIT_MS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Puts the pointer on a narrow tab bar, which makes it expand on hover, and waits until it has
 * widened and kept its size for a quiet period: a slow lab can draw two equal frames half way. Does
 * nothing when the bar is not narrow.
 *
 * @param driver The lab driver.
 */
export async function hoverNarrowBar(driver: Driver): Promise<void> {
  const bar = driver.selector('tabBar');
  const collapsed = await driver.evaluate<boolean>(
    `(() => { const list = document.querySelector(${quoteForJavaScriptSource(bar)}).classList; return list.contains('narrow') && list.contains('tabs-hover-collapsed'); })()`,
  );
  if (collapsed) {
    await driver.hover(bar);
    await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(bar)}).classList.contains('narrow')`);
    await settleLayout(driver, [bar]);
  }
}

/**
 * Moves the pointer off the tab bar onto the page area, so a hover-expanded compact bar can narrow again.
 *
 * @param driver The lab driver.
 */
export async function leaveBar(driver: Driver): Promise<void> {
  await driver.hover(NEUTRAL_AREA);
  await driver.hover(PAGE_AREA);
}

/**
 * Waits until an element stops moving between two frames, or gives up after a while.
 *
 * @param driver The lab driver.
 * @param css Selector of the element.
 */
export async function waitStill(driver: Driver, css: string): Promise<void> {
  const deadline = Date.now() + POPUP_WAIT_MS;
  while (Date.now() < deadline) {
    const still = await driver.evaluate<boolean>(`new Promise((resolve) => {
      const read = () => JSON.stringify(document.querySelector(${quoteForJavaScriptSource(css)}).getBoundingClientRect());
      const first = read();
      requestAnimationFrame(() => setTimeout(() => resolve(read() === first), ${FRAME_MS}));
    })`);
    if (still) {
      return;
    }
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

async function focusedElement(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(() => {
    const focused = document.activeElement;
    if (!focused) return 'nothing';
    return focused.tagName.toLowerCase() + (focused.id ? '#' + focused.id : '') + [...focused.classList].map((name) => '.' + name).join('');
  })()`);
}

export const FOCUS_POPUP = `(() => {
  const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
  if (popup && !popup.contains(document.activeElement)) {
    (popup.querySelector('input, textarea, select, button, [tabindex]') ?? popup).focus();
  }
})()`;

/**
 * Closes the open popup with Escape, after giving it the focus when it has none, and waits until none is left in the address field. Never throws.
 *
 * @param driver The lab driver.
 * @returns How it closed, or that the popup stayed open.
 */
export async function closePopup(driver: Driver): Promise<CloseOutcome> {
  const gone = (): Promise<boolean> =>
    driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(ANY_POPUP)})`, POPUP_WAIT_MS).then(() => true, () => false);
  const stayed = async (): Promise<StayedOpen> => ({
    kind: 'address popup',
    rect: await rectOf(driver, ANY_POPUP).catch(() => null),
    focus: await focusedElement(driver).catch(() => 'unreadable'),
  });
  const escape = async (): Promise<void> => {
    await driver.evaluate(FOCUS_POPUP);
    await driver.press('Escape');
  };
  return closeBy([{ gesture: 'Escape', run: escape }], gone, stayed);
}

/**
 * Waits for the layout to settle: the tab strip, the page area and any extra element read the same in two
 * consecutive frames, and stay so for a quiet period when there are extra elements.
 *
 * @param driver The lab driver.
 * @param extra CSS selectors of more elements to watch.
 * @throws {Error} When the layout keeps moving for 3 seconds.
 */
export async function settle(driver: Driver, extra: readonly string[] = [], collectReadings = true): Promise<void> {
  await settleLayout(driver, extra, collectReadings);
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
  await diagTabs(driver, `applyPosition ${position} before`);
  await setPref(driver, POSITION_PREF, position);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(driver.selector('tabsContainer'))})?.classList.contains(${quoteForJavaScriptSource(position)}) || document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))})?.classList.contains(${quoteForJavaScriptSource(position)})`);
  await diagTabs(driver, `applyPosition ${position} after`);
}

async function pointerOffBar(driver: Driver): Promise<void> {
  const bar = JSON.stringify(driver.selector('tabBar'));
  for (let attempt = 0; attempt < POINTER_ATTEMPTS; attempt++) {
    if (await driver.evaluate<boolean>(`!document.querySelector(${bar}).matches(':hover')`)) {
      return;
    }
    await leaveBar(driver);
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
  }
}

async function enterCompact(driver: Driver, toolbars: Toolbars, check: () => Promise<void>): Promise<void> {
  const narrow = await getPref<boolean>(driver, NARROW_PREF);
  const width = await getPref<number>(driver, WIDTH_PREF);
  const snap = (label: string): Promise<void> => diagTabs(driver, `compact ${label}`);
  try {
    await leaveBar(driver);
    await snap('after leaveBar');
    await toolbars.choose(COMPACT_WAVE);
    await snap('after choose');
    await toolbars.write(COMPACT_LISTS);
    await snap('after write');
    await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(COMPACT_WAVE)}`);
    await setPref(driver, NARROW_PREF, true);
    await snap('after narrow pref');
    await setPref(driver, WIDTH_PREF, COMPACT_WIDTH);
    await snap('after width pref');
    await pointerOffBar(driver);
    await snap('after pointerOffBar');
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))}).getBoundingClientRect().width <= ${COMPACT_WIDTH}`);
    await snap('after width wait');
    await waitForGroup(driver, toolbars, `${TAB_BAR_FIELD} ${GROUP}`, [COPY_BUTTON, SITE_BUTTON]);
    await snap('after group');
    await settle(driver);
    await snap('after settle');
    await check();
  } finally {
    await setPref(driver, NARROW_PREF, narrow);
    await setPref(driver, WIDTH_PREF, width);
    await leaveBar(driver).catch(() => undefined);
  }
}

async function inCompact(driver: Driver, check: () => Promise<void>): Promise<void> {
  const toolbars = new Toolbars(driver);
  await keepingToolbars(toolbars, () => enterCompact(driver, toolbars, check));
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
  driver.note(`diag[${Date.now()}] inPlacement ${placement} start original=${JSON.stringify(original)}`);
  try {
    await applyPosition(driver, placement === 'compact' ? POSITION_LEFT : placement);
    await (placement === 'compact' ? inCompact(driver, check) : check());
  } catch (error) {
    throw new Error(`[${placement}] ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  } finally {
    await setPref(driver, POSITION_PREF, original);
    await diagTabs(driver, `inPlacement ${placement} after restore pref`);
    await leaveBar(driver).catch(() => undefined);
    await diagTabs(driver, `inPlacement ${placement} after leaveBar`);
  }
}
