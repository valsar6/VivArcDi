import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { TAB_BAR_FIELD, navigate } from './addressActions.js';
import { PANEL, typeText, waitForDropdown } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { BLANK_PAGE } from './fixturePages.js';

export const ADDRESS_INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
export const SEARCH_ICON = `${PANEL} [data-vivarcdi-address-edit-search]`;
export const ROW_HEIGHT = 62;
export const PANEL_RADIUS = 32;
export const ROW_TOLERANCE = 1;

const VISITS = 12;
const VISIT_MS = 250;
const TYPED = 'blank';
const LIST_WAIT_MS = 5000;
const LIST_STEP_MS = 100;
const LIST_STEADY_READS = 5;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface AddressState {
  value: string;
  start: number;
  end: number;
  focused: boolean;
}

/**
 * Visits a few pages, so that Vivaldi has suggestions for the text of {@link typeForSuggestions}.
 *
 * @param driver The lab driver.
 */
export async function visitPages(driver: Driver): Promise<void> {
  for (let visit = 1; visit <= VISITS; visit += 1) {
    await navigate(driver, `${BLANK_PAGE}?visit=${visit}`);
    await pause(VISIT_MS);
  }
}

/**
 * Types over the open address and waits until Vivaldi's list keeps its size.
 *
 * @param driver The lab driver.
 * @returns The rect of the list.
 * @throws {Error} When the list does not open or never keeps its size.
 */
export async function typeForSuggestions(driver: Driver): Promise<Rect> {
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(ADDRESS_INPUT)})?.select()`);
  await typeText(driver, TYPED);
  await waitForDropdown(driver);
  const list = driver.selector('omniDropdown');
  const deadline = Date.now() + LIST_WAIT_MS;
  let last = '';
  let steady = 0;
  while (steady < LIST_STEADY_READS) {
    if (Date.now() > deadline) {
      throw new Error(`Vivaldi's suggestion list never kept its size: ${last}`);
    }
    const now = JSON.stringify(await rectOf(driver, list));
    steady = now === last ? steady + 1 : 0;
    last = now;
    await pause(LIST_STEP_MS);
  }
  return rectOf(driver, list);
}

/**
 * @param driver The lab driver.
 * @returns The text of the address field, its selection and whether it has the focus.
 */
export function addressState(driver: Driver): Promise<AddressState> {
  return driver.evaluate<AddressState>(`(() => {
    const input = document.querySelector(${quoteForJavaScriptSource(ADDRESS_INPUT)});
    return { value: input?.value ?? '', start: input?.selectionStart ?? -1, end: input?.selectionEnd ?? -1, focused: input !== null && document.activeElement === input };
  })()`);
}

/**
 * @param driver The lab driver.
 * @param css Selector of an element.
 * @returns Whether the element is in the document and drawn: displayed, visible and with a size.
 */
export function isDrawn(driver: Driver, css: string): Promise<boolean> {
  return driver.evaluate<boolean>(`(() => {
    const element = document.querySelector(${quoteForJavaScriptSource(css)});
    if (!element) return false;
    const box = element.getBoundingClientRect();
    return element.checkVisibility({ visibilityProperty: true }) && box.width > 0 && box.height > 0;
  })()`);
}

/**
 * @param problems What is wrong.
 * @param where What was open, for the message.
 * @throws {Error} When there is a problem.
 */
export function failOn(problems: string[], where: string): void {
  if (problems.length > 0) {
    throw new Error(`${where}: ${problems.join('; ')}`);
  }
}
