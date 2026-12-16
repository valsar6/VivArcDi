import type { Driver } from '../../../scripts/live/Driver.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';

const GLOBAL = '__vivarcdiInfoIconTrace';
const SAMPLE_MS = 20;
const MAX_STATES = 40;

export interface InfoIconTargets {
  popupCss: string;
  fieldCss: string;
  iconCss: string;
}

const START = ({ popupCss, fieldCss, iconCss }: InfoIconTargets): string => `(() => {
  const origin = performance.now();
  const states = [];
  const events = [];
  const at = () => Math.round(performance.now() - origin) + 'ms ';
  const describe = (node) => node instanceof Element
    ? node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + [...node.classList].slice(0, 2).map((name) => '.' + name).join('')
    : String(node);
  const read = () => 'popup=' + (document.querySelector(${JSON.stringify(popupCss)}) !== null)
    + ' panel=' + (document.querySelector(${JSON.stringify(fieldCss)})?.matches(':focus-within') === true)
    + ' icon=' + (document.querySelector(${JSON.stringify(iconCss)}) !== null)
    + ' active=' + describe(document.activeElement);
  let last = '';
  const sample = () => {
    const now = read();
    if (now !== last && states.length < ${MAX_STATES}) { states.push(at() + now); last = now; }
  };
  const onTrusted = (event) => {
    if (event.isTrusted && (event.type === 'pointerdown' || event.type === 'click')) events.push(at() + 'trusted ' + event.type + ' on ' + describe(event.target));
  };
  const onFocus = (event) => events.push(at() + event.type + ' ' + describe(event.target));
  sample();
  const timer = setInterval(sample, ${SAMPLE_MS});
  ['pointerdown', 'click'].forEach((type) => window.addEventListener(type, onTrusted, true));
  ['focusin', 'focusout'].forEach((type) => window.addEventListener(type, onFocus, true));
  window.${GLOBAL} = {
    stop: () => {
      clearInterval(timer);
      sample();
      ['pointerdown', 'click'].forEach((type) => window.removeEventListener(type, onTrusted, true));
      ['focusin', 'focusout'].forEach((type) => window.removeEventListener(type, onFocus, true));
      delete window.${GLOBAL};
      return 'states=[' + states.join(' | ') + '] events=[' + events.join(' | ') + ']';
    },
  };
  return true;
})()`;

/**
 * Starts recording what happens to the address panel and the site info popup from now on: the state of the popup,
 * the panel focus, the info icon and the active element at every change, the trusted presses, the focus moves, and
 * the window blur and untrusted presses of the escape trace. A failure to start is ignored.
 *
 * @param driver The lab driver.
 * @param targets The selectors of the popup, the address field and the info icon.
 */
export async function startInfoIconTrace(driver: Driver, targets: InfoIconTargets): Promise<void> {
  await startEscapeTrace(driver, targets.popupCss);
  await driver.evaluate<boolean>(START(targets)).catch(() => undefined);
}

/**
 * Stops the recording.
 *
 * @param driver The lab driver.
 * @returns The two timelines in one text, or `unreadable`.
 */
export async function stopInfoIconTrace(driver: Driver): Promise<string> {
  const states = await driver
    .evaluate<string>(`window.${GLOBAL}.stop()`)
    .then((text) => text, () => 'unreadable');
  return `${states}; page=[${await stopEscapeTrace(driver)}]`;
}
