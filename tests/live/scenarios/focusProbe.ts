import type { Driver } from '../../../scripts/live/Driver.js';
import { waitForButtons } from './addressActions.js';
import { classesOf, reset, waitForClass } from './appearProbe.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';
import { REMOVAL } from './popupGone.js';
import { openSiteInfo } from './siteInfo.js';

export type Opener = 'payload button' | 'native button';
export type FocusMoment = 'during appear' | 'after appear-done';

export const OPENERS: readonly Opener[] = ['payload button', 'native button'];
export const FOCUS_MOMENTS: readonly FocusMoment[] = ['during appear', 'after appear-done'];

const CLOSE_WITHIN_MS = 1200;
const OPEN_WAIT_MS = 3000;

const FOCUS_PAGE = (webviewCss: string): string => `(() => {
  const pages = [...document.querySelectorAll(${JSON.stringify(webviewCss)})];
  const page = pages.find((node) => node.getBoundingClientRect().width > 0 && getComputedStyle(node).visibility !== 'hidden');
  if (page === undefined) return 'no visible page webview among ' + pages.length;
  page.focus();
  const active = document.activeElement;
  return 'focused ' + (active === null ? 'none' : active.tagName.toLowerCase() + (active.id ? '#' + active.id : ''));
})()`;

export interface FocusCell {
  popupCss: string;
  opener: Opener;
  moment: FocusMoment;
  label: string;
}

async function openNative(driver: Driver, popupCss: string): Promise<void> {
  await waitForButtons(driver, 'the site info cannot be opened');
  await driver.click(driver.selector('siteInfoButton'));
  await driver.waitFor(`document.querySelector(${JSON.stringify(popupCss)})`, OPEN_WAIT_MS);
}

/**
 * One cell of the focus probe: opens the site info popup with the given button, moves the focus to the
 * visible page webview without any key, and notes whether the popup is gone within the limit, with the
 * trace of the page (blur, untrusted presses with their frames, exit classes, removal). Reports by note and
 * never fails on the outcome.
 *
 * @param driver The lab driver.
 * @param cell The popup selector, the button that opens it, the moment and the label for the note.
 */
export async function focusCell(driver: Driver, cell: FocusCell): Promise<void> {
  const { popupCss, opener, moment, label } = cell;
  let failure = '';
  try {
    await (opener === 'payload button' ? openSiteInfo(driver) : openNative(driver, popupCss));
  } catch (error) {
    driver.note(`focus probe, ${label}, ${opener}, ${moment}: opening failed: ${error instanceof Error ? error.message : String(error)}`);
    await reset(driver, popupCss);
    return;
  }
  await startEscapeTrace(driver, popupCss);
  if (moment === 'after appear-done') {
    await driver.evaluate<boolean>(waitForClass(popupCss, 'button-popup-appear-done'));
  }
  const before = await driver.evaluate<string>(classesOf(popupCss));
  const start = Date.now();
  let focused = 'unreadable';
  try {
    focused = await driver.evaluate<string>(FOCUS_PAGE(driver.selector('tabWebview')));
  } catch (error) {
    failure = ` focusing failed: ${error instanceof Error ? error.message : String(error)};`;
  }
  const gone = await driver.evaluate<boolean>(REMOVAL(popupCss, CLOSE_WITHIN_MS - (Date.now() - start))).catch(() => false);
  const trace = await stopEscapeTrace(driver);
  driver.note(`focus probe, ${label}, ${opener}, ${moment}: closed=${gone ? 'yes' : 'no'}; classes before the focus=[${before}]; ${focused};${failure} trace=[${trace}]`);
  await reset(driver, popupCss);
}
