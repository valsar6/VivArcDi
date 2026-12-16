import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const GLOBAL = '__vivarcdiInfoPressProbe';
const MAX_EVENTS = 60;

const START = (button: string, field: string): string => `(() => {
  const buttonCss = ${quoteForJavaScriptSource(button)};
  const fieldCss = ${quoteForJavaScriptSource(field)};
  const origin = performance.now();
  const events = [];
  const note = (text) => { if (events.length < ${MAX_EVENTS}) events.push(Math.round(performance.now() - origin) + 'ms ' + text); };
  const describe = (node) => node instanceof Element
    ? node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + [...node.classList].slice(0, 3).map((name) => '.' + name).join('')
    : String(node);
  const stateOf = () => {
    const native = document.querySelector(buttonCss);
    if (native === null) return 'button=missing';
    const rect = native.getBoundingClientRect();
    return 'button expanded=' + native.getAttribute('aria-expanded') + ' pressed=' + native.getAttribute('aria-pressed') +
      ' connected=' + native.isConnected + ' rect=' + Math.round(rect.width) + 'x' + Math.round(rect.height) +
      ' popups=' + document.querySelectorAll('.button-popup').length + ' panelFocus=' + (document.querySelector(fieldCss)?.matches(':focus-within') === true);
  };
  note('start ' + stateOf());
  const onPress = (event) => { if (!event.isTrusted && event.type === 'pointerdown') note('press ' + stateOf()); };
  const onFocusOut = (event) => note('focusout ' + describe(event.target) + ' to ' + describe(event.relatedTarget) + ' ' + stateOf());
  const onFocusIn = (event) => note('focusin ' + describe(event.target));
  const onBlur = () => note('window blur ' + stateOf());
  window.addEventListener('pointerdown', onPress, true);
  window.addEventListener('focusout', onFocusOut, true);
  window.addEventListener('focusin', onFocusIn, true);
  window.addEventListener('blur', onBlur, false);
  const frames = () => String(new Error().stack).split('\\n').slice(2).map((line) => (line.match(/at (?:async )?(\\S+)/) || [])[1]).filter(Boolean).slice(0, 6).join('<');
  const originalFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...args) {
    note('focus() on ' + describe(this) + ' from ' + frames());
    return originalFocus.apply(this, args);
  };
  const onTrusted = (event) => { if (event.isTrusted) note('trusted ' + event.type + ' on ' + describe(event.target)); };
  const trustedTypes = ['pointerdown', 'mousedown', 'mouseup', 'click'];
  trustedTypes.forEach((type) => window.addEventListener(type, onTrusted, true));
  const onClickBubble = (event) => { if (!event.isTrusted) note('untrusted ' + event.type + ' reached document bubble, defaultPrevented=' + event.defaultPrevented); };
  document.addEventListener('click', onClickBubble, false);
  document.addEventListener('mousedown', onClickBubble, false);
  const onButton = (event) => { if (!event.isTrusted) note('untrusted ' + event.type + ' at the native button, eventPhase=' + event.eventPhase); };
  const nativeButton = document.querySelector(buttonCss);
  ['pointerdown', 'mousedown', 'click'].forEach((type) => nativeButton?.addEventListener(type, onButton, false));
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        const target = record.target;
        if (target instanceof Element && (target.matches(buttonCss) || target.matches(fieldCss) || target.classList.contains('button-popup'))) {
          note('attr ' + record.attributeName + ' on ' + describe(target) + '=' + target.getAttribute(record.attributeName));
        }
        continue;
      }
      for (const node of record.removedNodes) {
        if (node instanceof Element && (node.matches(fieldCss) || node.querySelector(fieldCss) !== null || node.matches('.button-popup'))) note('removed ' + describe(node));
      }
      for (const node of record.addedNodes) {
        if (node instanceof Element && node.matches('.button-popup')) note('added ' + describe(node));
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-expanded', 'aria-pressed'] });
  window.${GLOBAL} = {
    stop: () => {
      observer.disconnect();
      window.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('focusout', onFocusOut, true);
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('blur', onBlur, false);
      HTMLElement.prototype.focus = originalFocus;
      trustedTypes.forEach((type) => window.removeEventListener(type, onTrusted, true));
      document.removeEventListener('click', onClickBubble, false);
      document.removeEventListener('mousedown', onClickBubble, false);
      ['pointerdown', 'mousedown', 'click'].forEach((type) => nativeButton?.removeEventListener(type, onButton, false));
      note('end ' + stateOf());
      delete window.${GLOBAL};
      return events.join(' | ');
    },
  };
  return true;
})()`;

const STOP = `window.${GLOBAL}.stop()`;

/**
 * Starts recording the state of the native button and of the address panel around a press: the attributes
 * of the button, focus moves, window blur and the popups added or removed. A failure to start is ignored.
 *
 * @param driver The lab driver.
 * @param buttonCss The selector of the native button.
 * @param fieldCss The selector of the address field.
 */
export async function startInfoPressProbe(driver: Driver, buttonCss: string, fieldCss: string): Promise<void> {
  await driver.evaluate<boolean>(START(buttonCss, fieldCss)).catch(() => undefined);
}

/**
 * Stops the recording.
 *
 * @param driver The lab driver.
 * @returns The timeline, or `unreadable`.
 */
export function stopInfoPressProbe(driver: Driver): Promise<string> {
  return driver.evaluate<string>(STOP).then((text) => text, () => 'unreadable');
}

const SHOWN_CHARS = 200;

/**
 * Reads what Vivaldi may look at before it opens the site info popup: the status, address and title of the
 * active tab, and the markup of the native button. A failure to read is reported as text.
 *
 * @param driver The lab driver.
 * @param buttonCss The selector of the native button.
 * @returns One line of facts.
 */
export function readPressContext(driver: Driver, buttonCss: string): Promise<string> {
  const button = quoteForJavaScriptSource(buttonCss);
  return driver
    .evaluate<string>(`new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      const native = document.querySelector(${button});
      resolve('tab status=' + tab?.status + ' url=' + (tab?.url || tab?.pendingUrl || '') + ' title=' + tab?.title +
        ' discarded=' + tab?.discarded + '; button=' + (native === null ? 'missing' : native.outerHTML.slice(0, ${SHOWN_CHARS})) +
        '; documentHasFocus=' + document.hasFocus());
    }))`)
    .then((text) => text, () => 'unreadable');
}
