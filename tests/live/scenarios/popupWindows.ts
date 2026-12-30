import { PopupGaveUp } from '../../../scripts/live/checks/RootGate.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { activeUrl, GROUP, SITE_BUTTON, TAB_BAR_FIELD, waitForButtons } from './addressActions.js';
import { hiddenReason, hoverNarrowBar, leaveBar, rectOf, settle, waitStill } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { closeBy, expectClosed } from './closeOutcome.js';
import type { CloseOutcome, StayedOpen } from './closeOutcome.js';
import { getPref, setPref } from './compactBar.js';
import { SETTLE_MS, TOLERANCE } from './column.js';
import { openSiteInfo } from './siteInfo.js';
import { armFixture, findFixture } from './siteControls.js';
import { systemClock, waitForPopupWindow } from './waits.js';
import type { PopupReading } from './waits.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export type Kind = 'site' | 'extension';

export interface Size {
  width: number;
  height: number;
}

export interface How {
  end: boolean;
  above: boolean;
}

export interface Follow {
  popup: Rect;
  anchor: Rect;
  scrollTop: number;
}

export interface Bounds extends Size {
  state: string;
}

export const KINDS: Kind[] = ['site', 'extension'];
export const START: How = { end: false, above: false };
export const SITE_SHORTCUT = `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`;
export const EXTENSION_SHORTCUT = `${TAB_BAR_FIELD} ${GROUP} [data-vivarcdi-address-action="extensionShortcut"]`;
export const MARGIN = 8;
export const POSITION_PREF = 'vivaldi.tabs.bar.position';
export const NO_FIXTURE =
  'the address field of the tab bar has no extension shortcut; the lab needs the fixture extension (--extension tests/live/fixtures/extension) and the shortcut';

const CLOSE_BUTTON = 'button[data-vivarcdi-popup-close]';
const PAGE_HEADING = 'h1';
const OURS = '[data-vivarcdi-popup], [data-vivarcdi-popup-state], [data-vivarcdi-popup-close]';
const GONE_WAIT_MS = 3000;
const ANIMATION_MS = 300;
const NEAR = 16;
const GRID = 5;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param driver The lab driver.
 * @param kind Which window.
 * @returns The selector of the popup it wraps, read from the selector catalog.
 */
export function popupCss(driver: Driver, kind: Kind): string {
  return driver.selector(kind === 'site' ? 'siteInfoPopup' : 'extensionPopup');
}

/**
 * @param kind Which window.
 * @returns The selector of the element it hangs from: the address field for the site info, which the info
 *   icon of the address panel opens, and the extension shortcut of ours for an extension.
 */
export function anchorCss(kind: Kind): string {
  return kind === 'site' ? TAB_BAR_FIELD : EXTENSION_SHORTCUT;
}

const READ_POPUP = (driver: Driver): string => `(() => ({
  popup: document.querySelector(${JSON.stringify(popupCss(driver, 'extension'))}) !== null,
  closeButton: document.querySelector(${JSON.stringify(CLOSE_BUTTON)}) !== null,
  extensionWebview: document.querySelector(${JSON.stringify(`${driver.selector('browser')} webview[src^="chrome-extension://"]`)}) !== null,
}))()`;

/**
 * @param driver The lab driver.
 * @returns What the page shows of an extension popup: the native popup, our close button, the extension webview.
 */
export function readPopup(driver: Driver): Promise<PopupReading> {
  return driver.evaluate<PopupReading>(READ_POPUP(driver));
}

async function openExtensionWindow(driver: Driver): Promise<void> {
  const anchor = anchorCss('extension');
  await waitForButtons(driver, 'a popup window cannot be opened');
  await driver.waitForElement(anchor).catch(() => Promise.reject(new Error(NO_FIXTURE)));
  await armFixture(driver, await findFixture(driver));
  await hoverNarrowBar(driver);
  await waitStill(driver, anchor);
  await driver.click(anchor);
  const outcome = await waitForPopupWindow(() => readPopup(driver), systemClock);
  if (outcome.state === 'gave-up') {
    throw new PopupGaveUp(outcome.cause);
  }
}

/**
 * Opens a window as a person does: the site info through the info icon of the address panel, an extension with
 * a real click on its shortcut of ours.
 *
 * @param driver The lab driver.
 * @param kind Which window.
 * @throws {Error} When the window does not open.
 */
export async function openWindow(driver: Driver, kind: Kind): Promise<void> {
  await (kind === 'site' ? openSiteInfo(driver) : openExtensionWindow(driver));
}

/**
 * Lets the opening animation end: the popups and their buttons keep their place for a quiet period.
 *
 * @param driver The lab driver.
 */
export async function afterOpen(driver: Driver): Promise<void> {
  await settle(driver, KINDS.flatMap((kind) => [popupCss(driver, kind), anchorCss(kind)]));
  await pause(ANIMATION_MS);
}

/**
 * @param driver The lab driver.
 * @returns What of ours is in the document: elements with a popup attribute or a close button.
 */
export async function leftovers(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`Array.from(document.querySelectorAll(${JSON.stringify(OURS)})).map((element) =>
    element.tagName.toLowerCase() + ' in ' + (element.closest('#browser') ? '#browser' : 'the document'))`);
}

const RECORD_FOCUS = `(() => {
  if (!window.__vivarcdiFocusLog) {
    const tag = (node) => node === window ? 'window' : node?.tagName ? node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (node.closest?.('.extension-popup') ? '(popup)' : '') : String(node);
    for (const type of ['blur', 'focus', 'focusin', 'focusout', 'pointerdown']) {
      window.addEventListener(type, (event) => window.__vivarcdiFocusLog.push([type, tag(event.target), tag(document.activeElement), event.isTrusted].join(' ')), true);
    }
  }
  window.__vivarcdiFocusLog = [];
})()`;

const READ_FOCUS = `JSON.stringify({
  events: window.__vivarcdiFocusLog ?? null,
  active: document.activeElement?.tagName.toLowerCase() + '#' + (document.activeElement?.id ?? ''),
  hasFocus: document.hasFocus(),
  browser: document.querySelector('#browser')?.className ?? null,
})`;

/**
 * Waits until the popup is gone and nothing of ours is left.
 *
 * @param driver The lab driver.
 * @param kind Which window.
 * @param how What closed it, for the message.
 * @throws {Error} When the popup stays, worded as `expectClosed` words it, or when something of ours stays.
 */
export async function expectGone(driver: Driver, kind: Kind, how: string): Promise<void> {
  const css = popupCss(driver, kind);
  const outcome = await closeBy(
    [{ gesture: how, run: async (): Promise<void> => undefined }],
    () => driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(css)})`, GONE_WAIT_MS).then(() => true, () => false),
    async (): Promise<StayedOpen> => ({
      kind: `${kind} window`,
      rect: await rectOf(driver, css).catch(() => null),
      focus: await driver.evaluate<string>(READ_FOCUS).catch(() => 'unreadable'),
    }),
  );
  expectClosed(outcome, `${kind} window`);
  await pause(ANIMATION_MS);
  const left = await leftovers(driver);
  if (left.length > 0) {
    throw new Error(`after ${how} the ${kind} window left ${left.join(', ')}`);
  }
}

const PRESS = (css: string): string => `(() => {
  const target = document.querySelector(${JSON.stringify(css)});
  if (!target) return false;
  const box = target.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  target.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1, isPrimary: true }));
  target.dispatchEvent(new MouseEvent('mousedown', init));
  target.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1, isPrimary: true }));
  target.dispatchEvent(new MouseEvent('mouseup', init));
  target.dispatchEvent(new MouseEvent('click', init));
  return true;
})()`;

/**
 * Cleans up after a scenario: a synthetic outside press on the tab strip, which Vivaldi answers by closing
 * its popups, then, when the popup stays, a real click of the driver on the tab strip; the pointer then
 * leaves the bar. Never throws.
 *
 * @param driver The lab driver.
 * @param kind Which window.
 * @returns How it closed, or that the window stayed open with the gestures tried.
 */
export async function closeWindow(driver: Driver, kind: Kind): Promise<CloseOutcome> {
  const css = popupCss(driver, kind);
  const gone = (): Promise<boolean> =>
    driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(css)})`, GONE_WAIT_MS).then(() => true, () => false);
  const stayed = async (): Promise<StayedOpen> => ({ kind: `${kind} window`, rect: await rectOf(driver, css).catch(() => null) });
  const outcome = await closeBy(
    [
      { gesture: 'synthetic press', run: async (): Promise<void> => void (await driver.evaluate<boolean>(PRESS(driver.selector('tabStrip')))) },
      { gesture: 'driver click', run: (): Promise<void> => clickOutside(driver, 'strip') },
    ],
    gone,
    stayed,
  );
  await leaveBar(driver).catch(() => undefined);
  await pause(ANIMATION_MS);
  return outcome;
}

/**
 * Clicks, as a person does, on the tab strip (outside the window) or over the page.
 *
 * @param driver The lab driver.
 * @param where The tab strip or the page webview.
 */
export async function clickOutside(driver: Driver, where: 'strip' | 'page'): Promise<void> {
  await driver.click(driver.selector(where === 'strip' ? 'tabStrip' : 'webviewContainer'));
}

/**
 * Moves the pointer over the page area, then clicks the heading of the page through the debugging target of
 * the active tab. A click sent to window.html over the page leaves the focus in the webview of an open
 * extension popup; this one is input to the page itself and asks for no focus.
 *
 * @param driver The lab driver.
 * @throws {Error} When the active tab has no target or its page has no heading.
 */
export async function clickInPage(driver: Driver): Promise<void> {
  await driver.hover(driver.selector('webviewContainer'));
  await driver.evaluate(RECORD_FOCUS);
  const url = await activeUrl(driver);
  const names = await driver.evaluate<unknown>(`new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (r) => resolve((r.value ?? r ?? []).map((e) => e.name))))`).catch(() => 'unreadable');
  const ws = await driver.evaluate<string | null>(`chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => { try { return String(JSON.parse(t.vivExtData || '{}').workspaceId ?? null); } catch { return 'unreadable'; } })`).catch(() => 'unreadable');
  driver.note(`diag[${Date.now()}] clickInPage tab=${url} ws=${String(ws)} names=${JSON.stringify(names)}`);
  await driver.clickInTab(url, PAGE_HEADING);
}

/**
 * Clicks the close button of the open window, found by its attribute.
 *
 * @param driver The lab driver.
 * @throws {Error} When there is no button.
 */
export async function clickCloseButton(driver: Driver): Promise<void> {
  try {
    await driver.waitForElement(CLOSE_BUTTON);
  } catch {
    throw new Error(`the open window has no close button (${CLOSE_BUTTON})`);
  }
  await driver.click(CLOSE_BUTTON);
}

/**
 * @param driver The lab driver.
 * @returns The size of the window of the browser.
 */
export async function windowSize(driver: Driver): Promise<Size> {
  return driver.evaluate<Size>('({ width: innerWidth, height: innerHeight })');
}

/**
 * @param popup The popup rectangle.
 * @param size The window size.
 * @returns What is outside the window.
 */
export function insideProblems(popup: Rect, size: Size): string[] {
  const inside = popup.left >= 0 && popup.top >= 0 && popup.right <= size.width + 1 && popup.bottom <= size.height + 1;
  return inside ? [] : [`the popup ${JSON.stringify(popup)} is outside the window ${JSON.stringify(size)}`];
}

/**
 * @param popup The popup rectangle.
 * @param anchor The button rectangle.
 * @param size The window size.
 * @param how Whether the popup aligns to the end of the button, and whether it sits above it.
 * @returns Why the popup is not where the placement puts it, empty when it is.
 */
export function placedProblems(popup: Rect, anchor: Rect, size: Size, how: How): string[] {
  const gap = how.above ? Math.abs(popup.bottom - anchor.top) : Math.abs(popup.top - anchor.bottom);
  const problems = gap > NEAR ? [`the popup is ${Math.round(gap)} px from the ${how.above ? 'top' : 'bottom'} of its button, expected within ${NEAR}`] : [];
  return [...problems, ...alignedProblems(popup, anchor, size, how.end)];
}

/**
 * Checks a window after the tab list scrolled under it: the list reached the wanted offset, and the window
 * is still placed at its button, wherever the button is now.
 *
 * @param after The window, its button and the scrollTop of the list after the scroll.
 * @param wantedTop The scrollTop the list was scrolled to.
 * @param size The window size.
 * @param how Whether the popup aligns to the end of the button, and whether it sits above it.
 * @returns Why the window did not follow its button or the list did not scroll, empty when all is right.
 */
export function followProblems(after: Follow, wantedTop: number, size: Size, how: How): string[] {
  const scrolled = Math.abs(after.scrollTop - wantedTop) <= TOLERANCE;
  const problems = scrolled ? [] : [`the tab list reads scrollTop ${after.scrollTop}, not ${wantedTop}`];
  return [...problems, ...placedProblems(after.popup, after.anchor, size, how)];
}

function alignedProblems(popup: Rect, anchor: Rect, size: Size, end: boolean): string[] {
  const reach = anchor.right - anchor.left;
  const clamped = popup.left <= MARGIN + 1 || popup.right >= size.width - MARGIN - 1;
  const aligned = end ? Math.abs(popup.right - anchor.right) : Math.abs(popup.left - anchor.left);
  return aligned > reach && !clamped ? [`the ${end ? 'end' : 'start'} of the popup is ${Math.round(aligned)} px from that of its button, expected within ${Math.round(reach)}`] : [];
}

/**
 * Counts the points of a 5 by 5 grid inside the popup where the element at the point is the popup.
 *
 * @param driver The lab driver.
 * @param css Selector of the popup.
 * @returns Why the popup is not hit everywhere, null when it is.
 */
export async function gridProblem(driver: Driver, css: string): Promise<string | null> {
  const { hits, total } = await driver.evaluate<{ hits: number; total: number }>(`(() => {
    const popup = document.querySelector(${JSON.stringify(css)});
    const box = popup.getBoundingClientRect();
    let hits = 0;
    let total = 0;
    for (let row = 0; row < ${GRID}; row++) {
      for (let col = 0; col < ${GRID}; col++) {
        const hit = document.elementFromPoint(box.left + 6 + ((box.width - 12) * col) / ${GRID - 1}, box.top + 6 + ((box.height - 12) * row) / ${GRID - 1});
        if (hit && hit.closest('[data-vivarcdi-popup-close]')) continue;
        total++;
        if (hit && popup.contains(hit)) hits++;
      }
    }
    return { hits, total };
  })()`);
  return hits === total ? null : `only ${hits} of ${total} points of the popup hit the popup`;
}

/**
 * Everything the criteria ask of an open window: visible, hit everywhere, inside the browser window and placed
 * as the case says.
 *
 * @param driver The lab driver.
 * @param kind Which window.
 * @param how Where it should be placed.
 * @returns The problems, empty when it is right.
 */
export async function windowProblems(driver: Driver, kind: Kind, how: How): Promise<string[]> {
  const css = popupCss(driver, kind);
  const hidden = await hiddenReason(driver, css);
  if (hidden) {
    return [hidden];
  }
  const popup = await rectOf(driver, css);
  const grid = await gridProblem(driver, css);
  const size = await windowSize(driver);
  return [...(grid ? [grid] : []), ...insideProblems(popup, size), ...placedProblems(popup, await rectOf(driver, anchorCss(kind)), size, how)];
}

/**
 * @param driver The lab driver.
 * @param css Selector of the popup.
 * @returns A description of the overlap when any point of the popup lies inside the tab strip, null when it is clear.
 */
export async function tabStripOverlap(driver: Driver, css: string): Promise<string | null> {
  return driver.evaluate<string | null>(`(() => {
    const popup = document.querySelector(${JSON.stringify(css)})?.getBoundingClientRect();
    const strip = document.querySelector(${JSON.stringify(driver.selector('tabStrip'))})?.getBoundingClientRect();
    if (!popup || !strip) return null;
    const clear = popup.right <= strip.left || popup.left >= strip.right || popup.bottom <= strip.top || popup.top >= strip.bottom;
    return clear ? null : 'popup [' + [popup.left, popup.top, popup.right, popup.bottom].join(',') + '] strip [' + [strip.left, strip.top, strip.right, strip.bottom].join(',') + ']';
  })()`);
}

/**
 * @param driver The lab driver.
 * @returns How many children #browser has.
 */
export async function browserChildren(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`document.querySelector(${JSON.stringify(driver.selector('browser'))}).children.length`);
}

/**
 * @param driver The lab driver.
 * @returns The state and size of the window of the browser.
 */
export async function readBounds(driver: Driver): Promise<Bounds> {
  return driver.evaluate<Bounds>(`new Promise((resolve) => chrome.windows.getCurrent((win) => resolve({ width: win.width, height: win.height, state: win.state })))`);
}

/**
 * Sets the size of the window of the browser and waits until the page area is not larger than it.
 *
 * @param driver The lab driver.
 * @param bounds The wanted size and state.
 */
export async function writeBounds(driver: Driver, bounds: Bounds): Promise<void> {
  const normal = bounds.state === 'normal';
  const update = normal ? { state: 'normal', width: bounds.width, height: bounds.height } : { state: bounds.state };
  await driver.evaluate(`new Promise((resolve) => chrome.windows.getCurrent((win) => chrome.windows.update(win.id, JSON.parse(${quoteForJavaScriptSource(JSON.stringify(update))}), () => resolve(true))))`);
  if (normal) {
    await driver.waitFor(`innerWidth <= ${bounds.width} && innerHeight <= ${bounds.height}`);
  }
  await settle(driver);
  await pause(SETTLE_MS / 3);
}

/**
 * Moves the tab bar and waits until Vivaldi has applied it.
 *
 * @param driver The lab driver.
 * @param position The wanted position.
 */
export async function movePosition(driver: Driver, position: string): Promise<void> {
  await setPref(driver, POSITION_PREF, position);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(driver.selector('tabsContainer'))})?.classList.contains(${quoteForJavaScriptSource(position)}) || document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))})?.classList.contains(${quoteForJavaScriptSource(position)})`);
  await settle(driver);
}

/**
 * Runs a check with the tab bar at a position and puts the preference back.
 *
 * @param driver The lab driver.
 * @param position The wanted position.
 * @param check What to look at.
 * @throws {Error} With the position in front of the message.
 */
export async function atPosition(driver: Driver, position: string, check: () => Promise<void>): Promise<void> {
  const original = await getPref<string>(driver, POSITION_PREF);
  try {
    await movePosition(driver, position);
    await check();
  } catch (error) {
    throw new Error(`[${position}] ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  } finally {
    await setPref(driver, POSITION_PREF, original);
    await leaveBar(driver).catch(() => undefined);
  }
}
