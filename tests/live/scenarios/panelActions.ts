import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { expectThat, CONTROLS_PANEL } from './siteControls.js';

export const PANEL_MENU = `${CONTROLS_PANEL} [data-vivarcdi-panel-menu]`;
const ADDED = 'globalThis.vivarcdiLabAdded';

export const pageAction = (id: 'share' | 'qr' | 'translate' | 'capture'): string =>
  `${CONTROLS_PANEL} button[data-vivarcdi-page-action="${id}"]`;

/**
 * Clicks a button of the panel once it is in the DOM and in view.
 *
 * @param driver The lab driver.
 * @param css Selector of the button.
 */
export async function clickInPanel(driver: Driver, css: string): Promise<void> {
  await driver.waitForElement(css);
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(css)}).scrollIntoView({ block: 'nearest' })`);
  await driver.click(css);
}

/**
 * Waits until the panel is gone.
 *
 * @param driver The lab driver.
 * @param problem The message when it stays.
 */
export async function expectClosed(driver: Driver, problem: string): Promise<void> {
  await expectThat(driver, `!document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)})`, problem);
}

/**
 * Starts recording the elements Vivaldi adds to the window, to find a native overlay or dialog.
 *
 * @param driver The lab driver.
 */
export async function watchAdded(driver: Driver): Promise<void> {
  await driver.evaluate(`(() => {
    ${ADDED} = [];
    const observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node instanceof HTMLElement) ${ADDED}.push(node);
    })));
    observer.observe(document.body, { childList: true, subtree: true });
    return true;
  })()`);
}

/**
 * @param driver The lab driver.
 * @returns The classes of the recorded elements that are still in the window and painted.
 */
export function addedAndShown(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`[...new Set((${ADDED} ?? [])
    .filter((node) => node.isConnected && node.getBoundingClientRect().width > 0)
    .map((node) => String(node.className)))]`);
}
