import { setTimeout as sleep } from 'node:timers/promises';
import type { Driver } from '../../../scripts/live/Driver.js';

const SAMPLE_MS = 16;
const SAMPLES = 60;
const VIVALDI_PROGRESS = '.page-progress-indicator';

/**
 * Runs an action and samples the CSS transitions that run inside the tab bar meanwhile. Vivaldi's own
 * page loading bar is left out: it fades out by itself after a page loads (`common.css`, `.progress-done`).
 *
 * @param driver The lab driver.
 * @param action What changes the sidebar.
 * @returns One line per transition seen: the element and the property.
 */
export async function transitionsDuring(driver: Driver, action: () => Promise<void>): Promise<string[]> {
  const bar = JSON.stringify(driver.selector('tabBar'));
  await driver.evaluate(`(() => {
    const seen = new Set();
    globalThis.vivarcdiTransitions = seen;
    let left = ${SAMPLES};
    const sample = () => {
      const host = document.querySelector(${bar});
      for (const animation of document.getAnimations()) {
        const target = animation.effect?.target;
        if (animation instanceof CSSTransition && host?.contains(target) && !target.matches(${JSON.stringify(VIVALDI_PROGRESS)})) {
          seen.add((target.getAttribute('data-vivarcdi-space-header') !== null ? 'space header' : target.className || target.tagName) + ' ' + animation.transitionProperty);
        }
      }
      left -= 1;
      if (left > 0) { setTimeout(sample, ${SAMPLE_MS}); }
    };
    sample();
    return true;
  })()`);
  await action();
  await sleep(SAMPLE_MS * SAMPLES);
  return driver.evaluate<string[]>('[...globalThis.vivarcdiTransitions]');
}
