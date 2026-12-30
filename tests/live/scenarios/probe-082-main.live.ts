import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel, openPanelByFocus, typeText } from './addressEdit.js';
import { BLANK_PAGE } from './fixturePages.js';
import { clickOutside } from './popupWindows.js';

const INPUT = quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`);
const STATE = `(() => {
  const input = document.querySelector(${INPUT});
  return { length: input?.value.length, start: input?.selectionStart, end: input?.selectionEnd, focused: document.activeElement === input, list: document.querySelector('.OmniDropdown') !== null, panel: document.querySelector(${quoteForJavaScriptSource(PANEL)}) !== null };
})()`;
const ROUNDS = 10;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function selection(driver: Driver): Promise<unknown[]> {
  const readings: unknown[] = [];
  for (const [way, open] of [['click', openPanel], ['click', openPanel], ['click', openPanel], ['focus', openPanelByFocus], ['focus', openPanelByFocus]] as const) {
    await open(driver);
    await pause(300);
    readings.push([way, await driver.evaluate(STATE)]);
    await closePanel(driver);
    await pause(600);
  }
  return readings;
}

async function closing(driver: Driver, wait: number, close: () => Promise<void>): Promise<unknown[]> {
  const readings: unknown[] = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    await openPanel(driver);
    await driver.evaluate(`document.querySelector(${INPUT})?.select()`);
    await typeText(driver, 'blank');
    await pause(wait);
    const typed = await driver.evaluate<{ list: boolean }>(STATE);
    await close();
    await pause(1500);
    readings.push([typed.list, await driver.evaluate(STATE)]);
    await driver.evaluate('document.activeElement?.blur()');
    await pause(300);
  }
  return readings;
}

const scenario: Scenario = {
  name: 'probe 082 main',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (let row = 1; row <= 14; row += 1) {
        await navigate(driver, `${BLANK_PAGE}?row=${row}`);
        await pause(250);
      }
      const result = {
        selection: await selection(driver),
        escapeSoon: await closing(driver, 800, () => driver.press('Escape')),
        escapeLate: await closing(driver, 2500, () => driver.press('Escape')),
        outside: await closing(driver, 1200, () => clickOutside(driver, 'page')),
      };
      throw new Error(`PROBE082 ${JSON.stringify(result)}`);
    });
  },
};

export default scenario;
