import { setTimeout as sleep } from 'node:timers/promises';
import type { CdpConnection } from './cdp/CdpConnection.js';
import { quoteForJavaScriptSource } from './JavaScriptSource.js';

/**
 * How long a launch waits for the window to show Vivaldi's interface (spec 112 Q-7, spec 114 FR-2).
 */
export const INTERFACE_WAIT_MS = 30_000;

const POLL_MS = 250;
const MS_PER_SECOND = 1000;

/**
 * Waits until the window of a launch shows its interface, so the payload starts on it without a reload.
 *
 * @param cdp Connection to window.html.
 * @param css The selector of Vivaldi's interface, `browser` of the catalog.
 * @param waitMs How long to wait.
 * @throws {Error} When the interface does not appear within the wait.
 */
export async function waitForInterface(cdp: CdpConnection, css: string, waitMs = INTERFACE_WAIT_MS): Promise<void> {
  const expression = `document.querySelector(${quoteForJavaScriptSource(css)}) !== null`;
  const deadline = Date.now() + waitMs;
  for (;;) {
    const reply = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
    if ((reply['result'] as { value?: unknown } | undefined)?.value === true) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`the window showed no ${css} within ${waitMs / MS_PER_SECOND} s`);
    }
    await sleep(POLL_MS);
  }
}
