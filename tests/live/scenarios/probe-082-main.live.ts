import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { PANEL, typeText } from './addressEdit.js';
import { BLANK_PAGE } from './fixturePages.js';
import { clickInPage, clickOutside } from './popupWindows.js';

const INPUT_CSS = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const INPUT = quoteForJavaScriptSource(INPUT_CSS);
const STATE = `(() => {
  const input = document.querySelector(${INPUT});
  return { length: input?.value.length, start: input?.selectionStart, end: input?.selectionEnd, focused: document.activeElement === input, list: document.querySelector('.OmniDropdown') !== null, panel: document.querySelector(${quoteForJavaScriptSource(PANEL)}) !== null };
})()`;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const LEFT_MS = 1500;
const HIDE = `(() => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); return true; })()`;

async function leaving(driver: Driver, close: () => Promise<void>): Promise<unknown[]> {
  const readings: unknown[] = [];
  for (let round = 0; round < 5; round += 1) {
    await navigate(driver, `${BLANK_PAGE}?leave=${round}`);
    await pause(400);
    await driver.click(INPUT_CSS);
    await pause(500);
    await driver.evaluate(`document.querySelector(${INPUT})?.select()`);
    await typeText(driver, 'blank');
    await pause(1200);
    const typed = await driver.evaluate(STATE);
    await close();
    await pause(LEFT_MS);
    const left = await driver.evaluate(STATE);
    await driver.evaluate(HIDE);
    await pause(300);
    readings.push({ typed, left, hidden: await driver.evaluate(STATE) });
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
      const ways: Array<[string, () => Promise<void>]> = [
        ['frame', (): Promise<void> => clickOutside(driver, 'page')],
        ['inPage', (): Promise<void> => clickInPage(driver)],
        ['tab', (): Promise<void> => driver.press('Tab')],
      ];
      const result: Record<string, unknown> = {};
      for (const [way, close] of ways) {
        try {
          result[way] = await leaving(driver, close);
        } catch (error) {
          result[way] = String(error);
        }
      }
      throw new Error(`PROBE082 ${JSON.stringify(result)}`);
    });
  },
};

export default scenario;
