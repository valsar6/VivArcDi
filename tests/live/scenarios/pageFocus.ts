import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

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
 * Takes the focus back from the page webview, so the next scenario starts from the browser interface.
 *
 * @param driver The lab driver.
 */
export async function releasePage(driver: Driver): Promise<void> {
  await driver.evaluate(`(() => {
    const view = ${visibleWebview(driver)};
    view?.blur();
    if (document.activeElement === view) {
      document.body.focus();
    }
  })()`);
}
