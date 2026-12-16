import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { INFO } from './addressEdit.js';

const WEBVIEW_FOCUS_PROBLEM = 'no visible page webview took the focus, so the blur would not come from the page';

function visibleWebview(driver: Driver): string {
  const css = quoteForJavaScriptSource(driver.selector('tabWebview'));
  return `[...document.querySelectorAll(${css})].find((view) => view.getBoundingClientRect().width > 0)`;
}

async function expectFocused(driver: Driver, script: string): Promise<void> {
  const focused = await driver.evaluate<boolean>(script);
  if (!focused) {
    throw new Error(WEBVIEW_FOCUS_PROBLEM);
  }
}

/**
 * Gives the focus to the visible page webview, as a person does by clicking the page.
 *
 * @param driver The lab driver.
 * @throws {Error} When no visible webview takes the focus.
 */
export async function focusPage(driver: Driver): Promise<void> {
  await expectFocused(driver, `(() => {
    const view = ${visibleWebview(driver)};
    view?.focus();
    return view !== undefined && document.activeElement === view;
  })()`);
}

/**
 * Presses the info icon of the address panel and, in the same task, gives the focus to the page: the window
 * blur reaches the popup window before the native site popup has been drawn.
 *
 * @param driver The lab driver.
 * @throws {Error} When the icon is missing or no visible webview takes the focus.
 */
export async function pressInfoIconThenFocusPage(driver: Driver): Promise<void> {
  const info = quoteForJavaScriptSource(INFO);
  await expectFocused(driver, `(() => {
    const icon = document.querySelector(${info});
    const view = ${visibleWebview(driver)};
    if (icon === null || view === undefined) {
      return false;
    }
    icon.click();
    view.focus();
    return document.activeElement === view;
  })()`);
}
