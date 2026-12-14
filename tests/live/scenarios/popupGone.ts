import type { Driver } from '../../../scripts/live/Driver.js';
import { FOCUS_POPUP, floatingMarks } from './addressPopups.js';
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

const POLL_MS = 50;

const opacityAfterFrame = (css: string): string => `new Promise((resolve) => requestAnimationFrame(() => {
  const popup = document.querySelector(${JSON.stringify(css)});
  resolve(popup === null ? 0 : Number(getComputedStyle(popup).opacity));
}))`;

const REMOVAL = (css: string, withinMs: number): string => `new Promise((resolve) => {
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
 * document. Vivaldi ignores a click outside during the first ~120 ms of the opening.
 *
 * @param driver The lab driver.
 * @param target The popup and its selector.
 * @param closing Escape, after giving the popup the focus when it has none, or a click outside it.
 * @returns Whether the popup was gone within the close limit of the request, and how long it took.
 * @throws {Error} When the popup is not fully opaque within the wait limit.
 */
export async function closeAndWatch(driver: Driver, target: Target, closing: Closing): Promise<{ gone: boolean; elapsedMs: number }> {
  await waitForPopupOpen(() => driver.evaluate<number>(opacityAfterFrame(target.popupCss)), systemClock, WAIT_LIMIT_MS, (limitMs) => `the ${target.what} popup did not reach opacity 1 within ${limitMs} ms before the ${closing}`);
  if (closing === 'Escape') {
    await driver.evaluate(FOCUS_POPUP);
  }
  const requested = Date.now();
  await (closing === 'Escape' ? driver.press('Escape') : clickOutsidePopup(driver, target.popupCss));
  const gone = await driver.evaluate<boolean>(REMOVAL(target.popupCss, CLOSE_LIMIT_MS - (Date.now() - requested)));
  return { gone, elapsedMs: Date.now() - requested };
}

/**
 * @param driver The lab driver.
 * @param target The popup and its selector.
 * @param closing The gesture, for the message.
 * @throws {Error} When the popup does not open in time, is still in the document at the close limit, or the page keeps a floating mark.
 */
export async function expectGoneWithin(driver: Driver, target: Target, closing: Closing): Promise<void> {
  const { gone } = await closeAndWatch(driver, target, closing);
  if (!gone) {
    throw new Error(`the ${target.what} popup was still in the DOM ${CLOSE_LIMIT_MS} ms after the ${closing}`);
  }
  const marks = await floatingMarks(driver);
  if (marks.attribute !== 0 || marks.properties !== 0) {
    throw new Error(`after ${closing} closed the ${target.what} popup the page keeps ${marks.attribute} floating attributes and ${marks.properties} popup properties`);
  }
}
