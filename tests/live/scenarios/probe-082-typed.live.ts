import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, typeText } from './addressEdit.js';
import { BLANK_PAGE } from './fixturePages.js';
import { clickOutside } from './popupWindows.js';

const INPUT_CSS = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const INPUT = quoteForJavaScriptSource(INPUT_CSS);

const INSTALL = `(() => {
  window.__probe082 = [];
  const start = () => { window.__probe082 = []; window.__probe082At = performance.now(); };
  window.__probe082Start = start;
  start();
  const name = (node) => !node || !node.closest ? String(node) : node.closest(${quoteForJavaScriptSource(TAB_BAR_FIELD)}) ? 'tabbar:' + node.tagName : node.closest('.toolbar-mainbar') ? 'mainbar:' + node.tagName : node.tagName + '.' + String(node.className).slice(0, 30);
  for (const type of ['focusin', 'focusout', 'keydown', 'keyup', 'mousedown', 'click']) {
    window.addEventListener(type, (event) => window.__probe082.push(Math.round(performance.now() - window.__probe082At) + ' ' + type + (event.key ? '=' + event.key : '') + (event.isTrusted ? '' : ' synthetic') + ' ' + name(event.target)), true);
  }
  return true;
})()`;

const STATE = `(() => {
  const read = (input) => {
    if (!input) return null;
    let fiber = input[Object.keys(input).find((key) => key.startsWith('__reactFiber'))];
    while (fiber && !(fiber.memoizedProps && 'typedUrl' in fiber.memoizedProps && 'pageContext' in fiber.memoizedProps)) fiber = fiber.return;
    const props = fiber?.memoizedProps ?? {};
    return { value: input.value.slice(0, 60), typedUrl: props.typedUrl === undefined ? 'undefined' : props.typedUrl, focus: String(props.pageContext?.focus), displayUrl: String(props.displayUrl).slice(0, 60) };
  };
  const active = document.activeElement;
  return {
    tabbar: read(document.querySelector(${INPUT})),
    mainbar: read(document.querySelector('.toolbar-mainbar input.UrlBar-UrlField')),
    active: active?.closest('.toolbar-mainbar') ? 'mainbar input' : active?.tagName + (active === document.querySelector(${INPUT}) ? ' tabbar input' : ''),
    lists: document.querySelectorAll('.OmniDropdown').length,
    panel: document.querySelector(${quoteForJavaScriptSource(PANEL)}) !== null,
    popups: document.querySelectorAll('.SiteInfo.button-popup, .SiteInfoButton > .button-popup').length,
  };
})()`;
const URL_NOW = `chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => tab.url)`;
const ESCAPE = `(() => { document.querySelector(${INPUT})?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true })); return true; })()`;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const WAYS: Array<[string, (driver: Driver) => Promise<unknown>]> = [
  ['escape', (driver): Promise<unknown> => driver.press('Escape')],
  ['page', (driver): Promise<unknown> => clickOutside(driver, 'page')],
  ['tab', (driver): Promise<unknown> => driver.press('Tab')],
];

async function openTyped(driver: Driver): Promise<void> {
  await driver.click(INPUT_CSS);
  await pause(400);
  await driver.evaluate(`document.querySelector(${INPUT})?.select()`);
  await typeText(driver, 'blank');
  await pause(450);
  await pause(450);
}

async function round(driver: Driver, leave: (driver: Driver) => Promise<unknown>, revert: boolean): Promise<unknown> {
  await navigate(driver, `${BLANK_PAGE}?a=1`);
  await pause(400);
  const reading: Record<string, unknown> = { start: await driver.evaluate(STATE) };
  await openTyped(driver);
  reading['typed'] = await driver.evaluate(STATE);
  await driver.evaluate('(window.__probe082Start(), true)');
  await leave(driver);
  await pause(450);
  await pause(450);
  reading['left'] = await driver.evaluate(STATE);
  reading['leftTrace'] = await driver.evaluate('window.__probe082');
  if (revert) {
    await driver.evaluate('(window.__probe082Start(), true)');
    await driver.evaluate(ESCAPE);
    await pause(450);
    reading['reverted'] = await driver.evaluate(STATE);
    reading['revertTrace'] = await driver.evaluate('window.__probe082');
  } else {
    await navigate(driver, `${BLANK_PAGE}?b=2`);
    await pause(450);
    reading['navigated'] = await driver.evaluate(STATE);
  }
  return reading;
}

async function infoWithText(driver: Driver): Promise<unknown> {
  await navigate(driver, `${BLANK_PAGE}?c=3`);
  await pause(400);
  await openTyped(driver);
  await driver.evaluate('(window.__probe082Start(), true)');
  await driver.click(INFO);
  await pause(450);
  await pause(450);
  return { state: await driver.evaluate(STATE), url: await driver.evaluate(URL_NOW), trace: await driver.evaluate('window.__probe082') };
}

const scenario: Scenario = {
  name: 'probe 082 typed',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (let row = 1; row <= 12; row += 1) {
        await navigate(driver, `${BLANK_PAGE}?row=${row}`);
        await pause(250);
      }
      await driver.evaluate(INSTALL);
      const result: Record<string, unknown> = {};
      const attempt = async (name: string, read: () => Promise<unknown>): Promise<void> => {
        try {
          result[name] = await read();
        } catch (error) {
          result[name] = String(error);
        }
      };
      for (const [name, leave] of WAYS) {
        await attempt(`${name}+navigate`, () => round(driver, leave, false));
        await attempt(`${name}+revert`, () => round(driver, leave, true));
      }
      await attempt('info', () => infoWithText(driver));
      throw new Error(`PROBE082 ${JSON.stringify(result)}`);
    });
  },
};

export default scenario;
