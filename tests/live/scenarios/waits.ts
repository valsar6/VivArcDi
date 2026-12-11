import type { GiveUpCause } from '../../../scripts/live/checks/RootGate.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { POPUP_WAIT_MS } from '../../../src/modules/addressactions/popups/PopupGiveUp.js';

export interface WaitClock {
  now(): number;
  sleep(ms: number): Promise<void>;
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

/**
 * Waits until a reading taken once a frame is the same in two consecutive frames.
 *
 * @param readFrame Reads the value after the next frame.
 * @param clock The clock; a fake one in tests.
 * @param limitMs How long to wait.
 * @throws {Error} When the reading keeps changing until the limit.
 */
export async function waitForStable(readFrame: () => Promise<string>, clock: WaitClock, limitMs = STABLE_LIMIT_MS): Promise<void> {
  const deadline = clock.now() + limitMs;
  let previous: string | null = null;
  while (clock.now() < deadline) {
    const current = await readFrame();
    if (current === previous) {
      return;
    }
    previous = current;
  }
  throw new Error(`the layout did not settle within ${limitMs} ms`);
}

/**
 * Waits for the layout to settle: the tab strip and the page area read the same in two consecutive frames.
 *
 * @param driver The lab driver.
 * @throws {Error} When the layout keeps moving for 3 seconds.
 */
export async function settleLayout(driver: Driver): Promise<void> {
  const areas = [driver.selector('tabStrip'), driver.selector('webviewContainer')].map((css) => JSON.stringify(css)).join(', ');
  const readFrame = (): Promise<string> =>
    driver.evaluate<string>(`new Promise((resolve) => requestAnimationFrame(() => resolve(JSON.stringify([${areas}].map((css) => document.querySelector(css)?.getBoundingClientRect())))))`);
  await waitForStable(readFrame, systemClock);
}
