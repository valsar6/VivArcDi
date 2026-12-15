import type { Driver } from '../../../scripts/live/Driver.js';
import { FOCUS_POPUP } from './addressPopups.js';
import { clickOutsidePopup } from './outsideClick.js';
import { REMOVAL, opacityAfterFrame } from './popupGone.js';
import { startAppearTiming, stopAppearTiming } from './appearTiming.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';

export type Gesture = 'trusted click on the native button' | 'trusted Escape';
export type Moment = 'during appear' | 'after appear-done';

export const GESTURES: readonly Gesture[] = ['trusted click on the native button', 'trusted Escape'];
export const MOMENTS: readonly Moment[] = ['during appear', 'after appear-done'];

const CLOSE_WITHIN_MS = 1200;
const WAIT_MS = 3000;
const RECORD_KEY = '__vivarcdiAppearProbe';

export const classesOf = (css: string): string => `(() => {
  const node = document.querySelector(${JSON.stringify(css)});
  return node === null ? 'absent' : [...node.classList].filter((name) => /appear|exit/.test(name)).join(' ') || 'none';
})()`;

export const waitForClass = (css: string, name: string): string => `new Promise((resolve) => {
  const limit = performance.now() + ${WAIT_MS};
  const check = () => {
    const node = document.querySelector(${JSON.stringify(css)});
    if (node !== null && node.classList.contains(${JSON.stringify(name)})) { resolve(true); return; }
    if (performance.now() > limit) { resolve(false); return; }
    requestAnimationFrame(check);
  };
  check();
})`;

const RECORD = (css: string): string => `(() => {
  const node = () => document.querySelector(${JSON.stringify(css)});
  const read = () => { const n = node(); return n === null ? 'absent' : [...n.classList].filter((name) => /appear|exit/.test(name)).join(' ') || 'none'; };
  const seen = [];
  const note = (event) => { if (event.isTrusted && seen.length < 4) seen.push(event.type + ' at ' + read()); };
  const types = ['keydown', 'pointerdown'];
  types.forEach((type) => window.addEventListener(type, note, true));
  window.${RECORD_KEY} = () => { types.forEach((type) => window.removeEventListener(type, note, true)); delete window.${RECORD_KEY}; return seen.join('; ') || 'none'; };
})()`;

const ACTIVE = `(() => {
  const active = document.activeElement;
  return active === null ? 'none' : active.tagName.toLowerCase() + (active.id ? '#' + active.id : '') + [...active.classList].slice(0, 3).map((name) => '.' + name).join('');
})()`;

const STOP_RECORD = `window.${RECORD_KEY} === undefined ? 'unreadable' : window.${RECORD_KEY}()`;

async function fire(driver: Driver, gesture: Gesture, buttonCss: string): Promise<void> {
  if (gesture === 'trusted Escape') {
    await driver.evaluate(FOCUS_POPUP);
    await driver.press('Escape');
    return;
  }
  await driver.clickAt(await driver.centre(buttonCss));
}

export async function reset(driver: Driver, popupCss: string): Promise<void> {
  const open = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(popupCss)}) !== null`);
  if (!open) return;
  await driver.evaluate<number>(opacityAfterFrame(popupCss)).catch(() => 0);
  await clickOutsidePopup(driver, popupCss).catch(() => undefined);
  await driver.evaluate<boolean>(REMOVAL(popupCss, CLOSE_WITHIN_MS)).catch(() => false);
}

export interface Cell {
  popupCss: string;
  open: (driver: Driver) => Promise<void>;
  gesture: Gesture;
  moment: Moment;
  label: string;
}

/**
 * One cell of the probe: opens the popup with the given function, waits for the moment, fires the gesture and
 * notes whether the popup is gone within the limit, with the classes the popup had when the gesture arrived.
 * Reports by note and never fails on the outcome.
 *
 * @param driver The lab driver.
 * @param cell The popup selector, how to open it, the gesture, the moment and the label for the note.
 */
export async function probeCell(driver: Driver, cell: Cell): Promise<void> {
  const { popupCss, open, gesture, moment, label } = cell;
  const buttonCss = driver.selector('siteInfoButton');
  await open(driver);
  await startAppearTiming(driver, popupCss);
  if (moment === 'after appear-done') {
    await driver.evaluate<boolean>(waitForClass(popupCss, 'button-popup-appear-done'));
  }
  await driver.evaluate(RECORD(popupCss));
  const before = await driver.evaluate<string>(classesOf(popupCss));
  const traced = gesture === 'trusted Escape';
  if (traced) await startEscapeTrace(driver, popupCss);
  const active = await driver.evaluate<string>(ACTIVE).catch(() => 'unreadable');
  let failure = '';
  const start = Date.now();
  try {
    await fire(driver, gesture, buttonCss);
  } catch (error) {
    failure = ` firing failed: ${error instanceof Error ? error.message : String(error)};`;
  }
  const gone = await driver.evaluate<boolean>(REMOVAL(popupCss, CLOSE_WITHIN_MS - (Date.now() - start))).catch(() => false);
  const trace = traced ? await stopEscapeTrace(driver) : '';
  const arrived = await driver.evaluate<string>(STOP_RECORD).catch(() => 'unreadable');
  const timing = await stopAppearTiming(driver);
  driver.note(`appear probe, ${label}, ${gesture}, ${moment}: closed=${gone ? 'yes' : 'no'}; classes before firing=[${before}]; at the event=[${arrived}];${failure} timing=[${timing}]; activeElement before the event=${active}${traced ? `; trace=[${trace}]` : ''}`);
  await reset(driver, popupCss);
}
