import type { Driver } from '../../../scripts/live/Driver.js';
import { FOCUS_POPUP, floatingMarks } from './addressPopups.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';
import { clickOutsidePopup } from './outsideClick.js';
import { systemClock, waitForPopupOpen } from './waits.js';

export type Closing = 'Escape' | 'outside click';

export interface Target {
  what: string;
  popupCss: string;
}

export const CLOSINGS: readonly Closing[] = ['Escape', 'outside click'];
const REMOVAL_LIMIT_MS = 1000;
const TIMING_MARGIN_MS = 200;
export const CLOSE_LIMIT_MS = REMOVAL_LIMIT_MS + TIMING_MARGIN_MS;
export const WAIT_LIMIT_MS = 400;

export interface CloseWatch {
  gone: boolean;
  elapsedMs: number;
  focusAfterFocusPopup?: string;
  focusAfterEscape?: string;
  trace?: string;
}

const POLL_MS = 50;
const ANY_POPUP = '.button-popup';
const ESCAPE_FOCUS_DELAY_MS = 100;
const UNREADABLE = 'unreadable';
const ACTIVE_TEXT = `active === null ? 'none' : active.tagName.toLowerCase() + (active.id ? '#' + active.id : '') + [...active.classList].map((name) => '.' + name).join('')`;

interface PopupDom {
  popup: boolean;
  opacity: number | null;
  popups: number;
  activeElement: string;
  inner: string;
  outer: string;
}

interface PopupFocus {
  activeElement: string;
  insidePopup: boolean;
}

function readPopupDom(driver: Driver, popupCss: string): Promise<PopupDom> {
  const popup = JSON.stringify(popupCss);
  const anyPopup = JSON.stringify(ANY_POPUP);
  return driver.evaluate<PopupDom>(`(() => {
    const node = document.querySelector(${popup});
    const active = document.activeElement;
    return {
      popup: node !== null,
      opacity: node === null ? null : Number(getComputedStyle(node).opacity),
      popups: document.querySelectorAll(${anyPopup}).length,
      activeElement: ${ACTIVE_TEXT},
      inner: innerWidth + 'x' + innerHeight,
      outer: outerWidth + 'x' + outerHeight,
    };
  })()`);
}

function readPopupFocus(driver: Driver, popupCss: string): Promise<PopupFocus> {
  const popup = JSON.stringify(popupCss);
  return driver.evaluate<PopupFocus>(`(() => {
    const node = document.querySelector(${popup});
    const active = document.activeElement;
    return {
      activeElement: ${ACTIVE_TEXT},
      insidePopup: node !== null && active !== null && node.contains(active),
    };
  })()`);
}

function describeFocus(focus: PopupFocus): string {
  return `${focus.activeElement} inside=${focus.insidePopup}`;
}

function focusText(driver: Driver, popupCss: string): Promise<string> {
  return readPopupFocus(driver, popupCss).then(describeFocus, () => UNREADABLE);
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function describePopupDom(facts: PopupDom): string {
  return [
    `popup=${facts.popup ? 'present' : 'missing'}`,
    `opacity=${facts.opacity === null ? 'absent' : facts.opacity}`,
    `popups=${facts.popups}`,
    `activeElement=${facts.activeElement}`,
    `inner=${facts.inner}`,
    `outer=${facts.outer}`,
  ].join(', ');
}

export const opacityAfterFrame = (css: string): string => `new Promise((resolve) => requestAnimationFrame(() => {
  const popup = document.querySelector(${JSON.stringify(css)});
  resolve(popup === null ? 0 : Number(getComputedStyle(popup).opacity));
}))`;

export const REMOVAL = (css: string, withinMs: number): string => `new Promise((resolve) => {
  const gone = () => document.querySelector(${JSON.stringify(css)}) === null;
  if (gone()) { resolve(true); return; }
  const finish = (value) => { observer.disconnect(); clearInterval(timer); clearTimeout(limit); resolve(value); };
  const observer = new MutationObserver(() => { if (gone()) finish(true); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  const timer = setInterval(() => { if (gone()) finish(true); }, ${POLL_MS});
  const limit = setTimeout(() => finish(gone()), ${Math.max(withinMs, 0)});
})`;

/**
 * Waits until the open popup is fully opaque, closes it by one gesture and waits for its removal from the
 * document. Vivaldi ignores a click outside during the first ~120 ms of the opening. On the Escape path it
 * also reads the focus right after giving the popup the focus and 100 ms after the key, and records a timeline
 * of the page (see escapeTrace) that it reports in the failure message, or as a report note when the popup closes.
 *
 * @param driver The lab driver.
 * @param target The popup and its selector.
 * @param closing Escape, after giving the popup the focus when it has none, or a click outside it.
 * @returns Whether the popup was gone within the close limit of the request, how long it took, and the
 *   focus readings on the Escape path.
 * @throws {Error} When the popup is not fully opaque within the wait limit.
 */
export async function closeAndWatch(driver: Driver, target: Target, closing: Closing): Promise<CloseWatch> {
  await waitForPopupOpen(() => driver.evaluate<number>(opacityAfterFrame(target.popupCss)), systemClock, WAIT_LIMIT_MS, (limitMs) => `the ${target.what} popup did not reach opacity 1 within ${limitMs} ms before the ${closing}`);
  return closing === 'Escape' ? closeByEscape(driver, target) : closeByClick(driver, target);
}

async function closeByClick(driver: Driver, target: Target): Promise<CloseWatch> {
  const requested = Date.now();
  await clickOutsidePopup(driver, target.popupCss);
  const gone = await driver.evaluate<boolean>(REMOVAL(target.popupCss, CLOSE_LIMIT_MS - (Date.now() - requested)));
  return { gone, elapsedMs: Date.now() - requested };
}

async function closeByEscape(driver: Driver, target: Target): Promise<CloseWatch> {
  await driver.evaluate(FOCUS_POPUP);
  const focusAfterFocusPopup = await focusText(driver, target.popupCss);
  await startEscapeTrace(driver, target.popupCss);
  let watch: CloseWatch;
  let trace: string;
  try {
    watch = await pressEscapeAndWatch(driver, target, focusAfterFocusPopup);
  } finally {
    trace = await stopEscapeTrace(driver);
  }
  if (watch.gone) driver.note(`Escape trace, ${target.what} popup: ${trace}`);
  return { ...watch, trace };
}

async function pressEscapeAndWatch(driver: Driver, target: Target, focusAfterFocusPopup: string): Promise<CloseWatch> {
  const requested = Date.now();
  await driver.press('Escape');
  const removal = driver.evaluate<boolean>(REMOVAL(target.popupCss, CLOSE_LIMIT_MS - (Date.now() - requested)));
  removal.catch(() => undefined);
  await pause(ESCAPE_FOCUS_DELAY_MS);
  const focusAfterEscape = await focusText(driver, target.popupCss);
  const gone = await removal;
  return { gone, elapsedMs: Date.now() - requested, focusAfterFocusPopup, focusAfterEscape };
}

/**
 * @param driver The lab driver.
 * @param target The popup and its selector.
 * @param closing The gesture, for the message.
 * @throws {Error} When the popup does not open in time, is still in the document at the close limit, or the page keeps a floating mark.
 */
export async function expectGoneWithin(driver: Driver, target: Target, closing: Closing): Promise<void> {
  const watch = await closeAndWatch(driver, target, closing);
  if (!watch.gone) {
    const facts = await readPopupDom(driver, target.popupCss).then(describePopupDom, () => UNREADABLE);
    const focus = watch.focusAfterFocusPopup === undefined ? '' : `, focusAfterFocusPopup=${watch.focusAfterFocusPopup}, focusAfterEscape=${watch.focusAfterEscape ?? UNREADABLE}, trace=[${watch.trace ?? UNREADABLE}]`;
    throw new Error(`the ${target.what} popup was still in the DOM ${CLOSE_LIMIT_MS} ms after the ${closing}; DOM at timeout: ${facts}${focus}`);
  }
  const marks = await floatingMarks(driver);
  if (marks.attribute !== 0 || marks.properties !== 0) {
    throw new Error(`after ${closing} closed the ${target.what} popup the page keeps ${marks.attribute} floating attributes and ${marks.properties} popup properties`);
  }
}
