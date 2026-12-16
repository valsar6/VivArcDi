import type { Driver } from '../../../scripts/live/Driver.js';

const GLOBAL = '__vivarcdiEscapeTrace';
const MARK = 'data-lab-popup-probe';
const MAX_EVENTS = 60;

const START = (popupCss: string): string => `(() => {
  const css = ${JSON.stringify(popupCss)};
  const mark = ${JSON.stringify(MARK)};
  const origin = performance.now();
  const events = [];
  const note = (text) => { if (events.length < ${MAX_EVENTS}) events.push(Math.round(performance.now() - origin) + 'ms ' + text); };
  const describe = (node) => node instanceof Element
    ? node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + [...node.classList].slice(0, 3).map((name) => '.' + name).join('')
    : String(node);
  const stateOf = (node) => [...node.classList].filter((name) => /exit|appear/.test(name)).join(' ') || 'none';
  const original = document.querySelector(css);
  if (original !== null) original.setAttribute(mark, '1');
  const onKeyCapture = (event) => note('keydown ' + event.key + ' trusted=' + event.isTrusted + ' at window capture');
  const onKeyBubble = (event) => note('keydown ' + event.key + ' defaultPrevented=' + event.defaultPrevented + ' at window bubble');
  const onKeyDocument = (event) => note('keydown ' + event.key + ' defaultPrevented=' + event.defaultPrevented + ' at document capture');
  const frames = () => String(new Error().stack).split('\\n').slice(1).map((line) => (line.match(/at (?:async )?(\\S+)/) || [])[1]).filter(Boolean).slice(0, 8).join('<');
  const onSynthetic = (event) => { if (!event.isTrusted) note('untrusted ' + event.type + ' on ' + describe(event.target) + (event.type === 'pointerdown' ? ' from ' + frames() : '')); };
  const onBlur = () => note('window blur, activeElement=' + describe(document.activeElement));
  const onFocusIn = (event) => note('focusin ' + describe(event.target));
  const onFocusOut = (event) => note('focusout ' + describe(event.target));
  const realFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...args) {
    note('focus() on ' + describe(this) + ' from ' + frames());
    return realFocus.apply(this, args);
  };
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
  window.addEventListener('keydown', onKeyCapture, true);
  window.addEventListener('keydown', onKeyBubble, false);
  document.addEventListener('keydown', onKeyDocument, true);
  window.addEventListener('blur', onBlur, false);
  types.forEach((type) => window.addEventListener(type, onSynthetic, true));
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target instanceof Element && (record.target.hasAttribute(mark) || record.target.matches(css))) {
          note((record.target.hasAttribute(mark) ? 'original' : 'other') + ' popup classes: ' + stateOf(record.target));
        }
        continue;
      }
      for (const node of record.removedNodes) {
        if (node instanceof Element && (node.hasAttribute(mark) || node.querySelector('[' + mark + ']') !== null)) note('original popup removed');
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        const hit = node.matches(css) ? node : node.querySelector(css);
        if (hit !== null) note((hit.hasAttribute(mark) ? 'original' : 'new') + ' popup added');
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.${GLOBAL} = {
    stop: () => {
      observer.disconnect();
      HTMLElement.prototype.focus = realFocus;
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      window.removeEventListener('keydown', onKeyCapture, true);
      window.removeEventListener('keydown', onKeyBubble, false);
      document.removeEventListener('keydown', onKeyDocument, true);
      window.removeEventListener('blur', onBlur, false);
      types.forEach((type) => window.removeEventListener(type, onSynthetic, true));
      const current = document.querySelector(css);
      const identity = current === null ? 'absent' : current.hasAttribute(mark) ? 'original' : 'new';
      if (original !== null) original.removeAttribute(mark);
      delete window.${GLOBAL};
      return 'node=' + identity + '; ' + (events.length === 0 ? 'no events' : events.join(' | '));
    },
  };
  return true;
})()`;

const STOP = `window.${GLOBAL}.stop()`;

/**
 * Starts recording what the page does to a popup: keydown timing and defaultPrevented at the window, focus changes with the callers of `focus()`, untrusted
 * pointer and click events, and the removal, addition and exit classes of the popup, with the node marked so a
 * reopened popup is told from the original. A failure to start is ignored: the scenario must not depend on it.
 *
 * @param driver The lab driver.
 * @param popupCss The selector of the popup.
 */
export async function startEscapeTrace(driver: Driver, popupCss: string): Promise<void> {
  await driver.evaluate<boolean>(START(popupCss)).catch(() => undefined);
}

/**
 * Stops the recording and removes its listeners and mark.
 *
 * @param driver The lab driver.
 * @returns The final identity of the popup node and the timeline, or `unreadable`.
 */
export function stopEscapeTrace(driver: Driver): Promise<string> {
  return driver.evaluate<string>(STOP).then((text) => text, () => 'unreadable');
}
