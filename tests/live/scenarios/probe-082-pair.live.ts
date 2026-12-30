import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD } from './addressActions.js';
import { PANEL } from './addressEdit.js';
import press from './address-edit-popup-info-icon-takes-the-press.live.js';
import resize from './address-edit-popup-follows-a-resized-browser-window.live.js';

const INPUT = quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`);

const INSTALL = `(() => {
  const began = performance.now();
  const log = [];
  window.__pair082 = log;
  const add = (text) => { if (log.length < 700) log.push(Math.round(performance.now() - began) + ' ' + text); };
  window.__pair082Mark = add;
  const name = (node) => !node || !node.closest ? String(node) : node.closest(${quoteForJavaScriptSource(TAB_BAR_FIELD)}) ? 'tabbar:' + node.tagName : node.closest('.toolbar-mainbar') ? 'mainbar:' + node.tagName : node.tagName;
  for (const type of ['focusin', 'focusout', 'keydown', 'mousedown']) {
    window.addEventListener(type, (event) => add(type + (event.key ? '=' + event.key : '') + (event.isTrusted ? '' : ' synthetic') + ' ' + name(event.target)), true);
  }
  const typedOf = (fiber) => fiber?.memoizedProps && 'typedUrl' in fiber.memoizedProps ? String(fiber.memoizedProps.typedUrl).slice(0, 20) : '-';
  const read = (input) => {
    if (!input) return 'none';
    let fiber = input[Object.keys(input).find((key) => key.startsWith('__reactFiber'))];
    while (fiber && !(fiber.memoizedProps && 'typedUrl' in fiber.memoizedProps && 'pageContext' in fiber.memoizedProps)) fiber = fiber.return;
    return 'value=' + input.value.slice(0, 12) + '..' + input.value.slice(-12) + ' typed=' + typedOf(fiber) + '/' + typedOf(fiber?.alternate) + ' focus=' + fiber?.memoizedProps?.pageContext?.focus;
  };
  let last = '';
  window.setInterval(() => {
    const now = 'TAB ' + read(document.querySelector(${INPUT})) + ' | MAIN ' + read(document.querySelector('.toolbar-mainbar input.UrlBar-UrlField')) + ' | lists=' + document.querySelectorAll('.OmniDropdown').length + ' panel=' + (document.querySelector(${quoteForJavaScriptSource(PANEL)}) !== null) + ' active=' + name(document.activeElement);
    if (now !== last) { last = now; add(now); }
  }, 10);
  return true;
})()`;

const scenario: Scenario = {
  name: 'probe 082 pair',
  spec: '082',
  run: async (driver, context) => {
    await driver.evaluate(INSTALL);
    const result: Record<string, string> = {};
    for (const [name, one] of [['resize', resize], ['press', press]] as const) {
      await driver.reset();
      await driver.evaluate(`(window.__pair082Mark('#### ${name}'), true)`);
      result[name] = await one.run(driver, context).then(() => 'pass', (error: unknown) => String(error).slice(0, 600));
    }
    throw new Error(`PROBE082 ${JSON.stringify({ result, log: await driver.evaluate('window.__pair082') })}`);
  },
};

export default scenario;
