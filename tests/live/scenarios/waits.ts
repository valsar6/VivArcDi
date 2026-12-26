import type { GiveUpCause } from '../../../scripts/live/checks/RootGate.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { POPUP_WAIT_MS } from '../../../src/modules/addressactions/popups/PopupGiveUp.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export interface WaitClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export interface StableWaitOptions {
  quietMs?: number;
  collectReadings?: boolean;
}

export interface PopupReading {
  popup: boolean;
  closeButton: boolean;
  extensionWebview: boolean;
}

export type PopupWait = { state: 'appeared' } | { state: 'gave-up'; cause: GiveUpCause };

export const POPUP_WAIT_MARGIN_MS = 1000;
export const POPUP_LIMIT_MS = POPUP_WAIT_MS + POPUP_WAIT_MARGIN_MS;
export const POPUP_POLL_MS = 50;
export const STABLE_LIMIT_MS = 3000;
export const QUIET_MS = 200;
const MIN_FRAMES = 3;
export const FULLY_OPEN_OPACITY = 0.99;

export const systemClock: WaitClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

function giveUpCause(reading: PopupReading): GiveUpCause {
  if (reading.popup) {
    return 'unattached';
  }
  return reading.extensionWebview ? 'unmatched' : 'none';
}

function decided(reading: PopupReading, seenButton: boolean): PopupWait | null {
  if (reading.popup && (reading.closeButton || !seenButton)) {
    return { state: 'appeared' };
  }
  return seenButton && !reading.closeButton ? { state: 'gave-up', cause: giveUpCause(reading) } : null;
}

function recordReading(readings: string[] | null, reading: string): void {
  if (readings === null) {
    return;
  }
  readings.push(reading);
  if (readings.length > 20) {
    readings.shift();
  }
}

function readingDetails(readings: string[] | null): string {
  return readings !== null && readings.length > 0 ? `; frame readings: ${readings.join(' -> ')}` : '';
}

/**
 * Waits for a popup window with two conditions and one limit: the native popup appears (return at once), or
 * the close button of our window, seen once, is removed by the give-up (return with the cause).
 *
 * @param read Reads the page: the `extensionPopup` match, the close button and the extension webview.
 * @param clock The clock; a fake one in tests.
 * @param limitMs The limit, the give-up time plus a margin by default.
 * @returns What happened first.
 * @throws {Error} When neither happens within the limit.
 */
export async function waitForPopupWindow(read: () => Promise<PopupReading>, clock: WaitClock, limitMs = POPUP_LIMIT_MS): Promise<PopupWait> {
  const deadline = clock.now() + limitMs;
  let seenButton = false;
  while (clock.now() < deadline) {
    const reading = await read();
    seenButton = seenButton || reading.closeButton;
    const settled = decided(reading, seenButton);
    if (settled !== null) {
      return settled;
    }
    await clock.sleep(POPUP_POLL_MS);
  }
  throw new Error(`neither a popup window nor its give-up appeared within ${limitMs} ms`);
}

function mayStillSettle(frames: number, now: number, deadline: number): boolean {
  return now < deadline || frames < MIN_FRAMES;
}

/**
 * Waits until a reading taken once a frame is the same in two consecutive frames and has stayed the same for
 * a quiet period. The lab sometimes draws no frame for several seconds, so the limit alone does not end the
 * wait: a layout is said to move only after at least three frames were read.
 *
 * @param readFrame Reads the value after the next frame.
 * @param clock The clock; a fake one in tests.
 * @param limitMs How long to wait.
 * @param options Quiet period and optional bounded frame history for timeout diagnostics.
 * @throws {Error} When the reading keeps changing until the limit.
 */
export async function waitForStable(
  readFrame: () => Promise<string>,
  clock: WaitClock,
  limitMs = STABLE_LIMIT_MS,
  options: StableWaitOptions = {},
): Promise<void> {
  const deadline = clock.now() + limitMs;
  let previous: string | null = null;
  let since = clock.now();
  const readings = options.collectReadings ? [] : null;
  const quietMs = options.quietMs ?? 0;
  for (let frames = 0; mayStillSettle(frames, clock.now(), deadline); frames += 1) {
    const current = await readFrame();
    recordReading(readings, current);
    const now = clock.now();
    if (current === previous) {
      if (now - since >= quietMs) {
        return;
      }
    } else {
      since = now;
    }
    previous = current;
  }
  throw new Error(`the layout did not settle within ${limitMs} ms${readingDetails(readings)}`);
}

/**
 * Waits until the popup reads as fully opaque in two consecutive frames, which is when Vivaldi no longer
 * ignores a click outside it.
 *
 * @param readOpacity Reads the opacity of the popup after the next frame, 0 when there is no popup.
 * @param clock The clock; a fake one in tests.
 * @param limitMs How long to wait.
 * @param describeFailure Builds the message of the error from the limit, so the caller can name the popup and the gesture.
 * @throws {Error} When the popup is not fully opaque for two frames in a row before the limit.
 */
export async function waitForPopupOpen(readOpacity: () => Promise<number>, clock: WaitClock, limitMs: number, describeFailure: (limitMs: number) => string): Promise<void> {
  const deadline = clock.now() + limitMs;
  let opaqueFrames = 0;
  while (clock.now() < deadline) {
    opaqueFrames = (await readOpacity()) >= FULLY_OPEN_OPACITY ? opaqueFrames + 1 : 0;
    if (opaqueFrames >= 2) {
      return;
    }
  }
  throw new Error(describeFailure(limitMs));
}

/**
 * Waits for the layout to settle: the tab strip, the page area and any extra element read the same in two
 * consecutive frames. With extra elements the reading must also stay the same for a quiet period, so a popup
 * that has not started to move yet is not taken for a popup that has arrived.
 *
 * @param driver The lab driver.
 * @param extra CSS selectors of more elements to watch, such as a popup and its button; an element that is
 *   not in the page reads as absent.
 * @throws {Error} When the layout keeps moving for 3 seconds.
 */
export async function settleLayout(driver: Driver, extra: readonly string[] = [], collectReadings = true): Promise<void> {
  const areas = [driver.selector('tabStrip'), driver.selector('webviewContainer'), ...extra].map((css) => quoteForJavaScriptSource(css)).join(', ');
  const readFrame = (): Promise<string> =>
    driver.evaluate<string>(`new Promise((resolve) => requestAnimationFrame(() => resolve(JSON.stringify([${areas}].map((css) => document.querySelector(css)?.getBoundingClientRect())))))`);
  await waitForStable(readFrame, systemClock, STABLE_LIMIT_MS, {
    quietMs: extra.length > 0 ? QUIET_MS : 0,
    collectReadings,
  });
}
