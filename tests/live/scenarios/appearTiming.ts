import type { Driver } from '../../../scripts/live/Driver.js';

const GLOBAL = '__vivarcdiAppearTiming';
const GIVE_UP_MS = 6000;

const START = (popupCss: string): string => `(() => {
  const css = ${JSON.stringify(popupCss)};
  const origin = performance.now();
  const at = {};
  const elapsed = () => Math.round(performance.now() - origin);
  const look = () => {
    const node = document.querySelector(css);
    if (node === null) return false;
    if (at.added === undefined) at.added = elapsed();
    if (at.opaque === undefined && Number(getComputedStyle(node).opacity) >= 0.99) at.opaque = elapsed();
    if (at.done === undefined && node.classList.contains('button-popup-appear-done')) at.done = elapsed();
    return at.done !== undefined;
  };
  const observer = new MutationObserver(() => { look(); });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  let frame = 0;
  const loop = () => {
    if (!look() && performance.now() - origin < ${GIVE_UP_MS}) frame = requestAnimationFrame(loop);
  };
  loop();
  const span = (from, to) => at[from] === undefined || at[to] === undefined ? 'n/a' : (at[to] - at[from]) + 'ms';
  window.${GLOBAL} = {
    stop: () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete window.${GLOBAL};
      return 'added->opaque=' + span('added', 'opaque') + ' opaque->done=' + span('opaque', 'done') + ' added->done=' + span('added', 'done');
    },
  };
})()`;

const STOP = `window.${GLOBAL} === undefined ? 'unreadable' : window.${GLOBAL}.stop()`;

/**
 * Starts timing the appearance of a popup from the page, before it is opened. Never throws.
 *
 * @param driver The lab driver.
 * @param popupCss Selector of the popup.
 */
export async function startAppearTiming(driver: Driver, popupCss: string): Promise<void> {
  await driver.evaluate(START(popupCss)).catch(() => undefined);
}

/**
 * Stops the timing and gives its readings: from the popup added to fully opaque, from opaque to
 * button-popup-appear-done, and from added to appear-done; n/a for a moment that did not come.
 *
 * @param driver The lab driver.
 * @returns The readings, or "unreadable".
 */
export function stopAppearTiming(driver: Driver): Promise<string> {
  return driver.evaluate<string>(STOP).catch(() => 'unreadable');
}
