import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { activeUrl, COPY_BUTTON, GROUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel } from './addressEdit.js';

const SENTINEL = 'vivarcdi-119-before-the-copy';
const COPY = `${TAB_BAR_FIELD} ${GROUP} ${COPY_BUTTON}`;
const INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const FOCUS_WAIT_MS = 3000;
const VISIBLE_WAIT_MS = 3000;
const CLIPBOARD_WAIT_MS = 5000;
const SETTLE_MS = 300;
const POLL_MS = 100;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function readClipboard(driver: Driver): Promise<string | null> {
  return driver.evaluate<string | null>('navigator.clipboard.readText().catch(() => null)');
}

async function waitForFocus(driver: Driver): Promise<void> {
  try {
    await driver.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(INPUT)})`, FOCUS_WAIT_MS);
  } catch (error) {
    throw new Error('the address field did not take the focus when the address opened', { cause: error });
  }
}

async function waitForCopy(driver: Driver): Promise<void> {
  const expression = `(() => {
    const button = document.querySelector(${JSON.stringify(COPY)});
    if (!button) return false;
    const style = getComputedStyle(button);
    const box = button.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
  })()`;
  try {
    await driver.waitFor(expression, VISIBLE_WAIT_MS);
  } catch (error) {
    throw new Error('Copy link is not visible while the address is open', { cause: error });
  }
}

async function waitForClipboard(driver: Driver, expected: string): Promise<void> {
  const deadline = Date.now() + CLIPBOARD_WAIT_MS;
  let held = await readClipboard(driver);
  while (held !== expected) {
    if (Date.now() > deadline) {
      throw new Error(`the clipboard holds ${JSON.stringify(held)}, expected the address ${JSON.stringify(expected)}`);
    }
    await pause(POLL_MS);
    held = await readClipboard(driver);
  }
}

async function stateProblems(driver: Driver): Promise<string[]> {
  const state = await driver.evaluate<{ panel: boolean; focused: boolean }>(`({
    panel: document.querySelector(${JSON.stringify(PANEL)}) !== null,
    focused: document.activeElement === document.querySelector(${JSON.stringify(INPUT)}),
  })`);
  const problems: string[] = [];
  if (!state.panel) {
    problems.push('pressing Copy link closed the address panel');
  }
  if (!state.focused) {
    problems.push('pressing Copy link took the focus from the address field');
  }
  return problems;
}

const scenario: Scenario = {
  name: 'copy link works while the address is open',
  spec: '119',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const address = await activeUrl(driver);
      const saved = await readClipboard(driver);
      try {
        await openPanel(driver);
        await waitForFocus(driver);
        await waitForCopy(driver);
        await driver.evaluate(`navigator.clipboard.writeText(${JSON.stringify(SENTINEL)}).then(() => true)`);
        await driver.click(COPY);
        await waitForClipboard(driver, address);
        await pause(SETTLE_MS);
        const problems = await stateProblems(driver);
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      } finally {
        await closePanel(driver);
        if (saved !== null) {
          await driver.evaluate(`navigator.clipboard.writeText(${JSON.stringify(saved)}).then(() => true)`).catch(() => undefined);
        }
      }
    });
  },
};

export default scenario;
