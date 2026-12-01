import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, activeUrl, withAddressInTabBar } from './addressActions.js';
import { closePanel, gridHits, highlight, openPanel, pageHasFocus, typeText, waitForDropdown, waitForHighlight, waitPanelGone } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import { MARGIN, readBounds, windowSize, writeBounds } from './popupWindows.js';

const SUGGESTION = 'vivaldi';
const SUBMIT = 'example.com';
const TARGET = 'https://example.com';
const INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const SHORT = { width: 900, height: 400, state: 'normal' };
const BOTTOM_TOLERANCE = 2;
const KEY_SETTLE_MS = 150;
const NAVIGATE_WAIT_MS = 15_000;
const POLL_MS = 100;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const onTarget = (url: string): boolean => {
  try {
    return new URL(url).origin === TARGET;
  } catch {
    return false;
  }
};

async function gridProblems(driver: Driver): Promise<string[]> {
  const grid = await gridHits(driver, `${driver.selector('omniDropdown')} .OmniDropdown-Collection`);
  return grid.total === 0 || grid.hits !== grid.total
    ? [`only ${grid.hits} of ${grid.total} points of the suggestion list hit it: it is clipped`]
    : [];
}

async function highlightProblems(driver: Driver): Promise<string[]> {
  const problems: string[] = [];
  const first = await highlight(driver);
  if (first !== 'omni_option_0') {
    problems.push(`the first suggestion is not highlighted: aria-activedescendant is ${JSON.stringify(first)}`);
  }
  await driver.press('ArrowDown');
  await pause(KEY_SETTLE_MS);
  const second = await highlight(driver);
  if (second !== 'omni_option_1') {
    problems.push(`ArrowDown did not move the highlight: aria-activedescendant is ${JSON.stringify(second)}`);
  }
  return problems;
}

async function cappedProblems(driver: Driver): Promise<string[]> {
  const size = await windowSize(driver);
  const list = await rectOf(driver, `${driver.selector('omniDropdown')} .OmniDropdown-Collection`);
  return list.bottom > size.height - MARGIN + BOTTOM_TOLERANCE
    ? [`the list bottom ${Math.round(list.bottom)} is past ${Math.round(size.height - MARGIN)} in a ${size.width}x${size.height} window`]
    : [];
}

async function closedProblems(driver: Driver): Promise<string[]> {
  const problems: string[] = [];
  const list = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(driver.selector('omniDropdown'))}) !== null`);
  if (list) {
    problems.push("Vivaldi's suggestion list stayed open after Escape");
  }
  if (!(await pageHasFocus(driver))) {
    problems.push('the focus did not go to the page after Escape');
  }
  return problems;
}

async function keyboardPart(driver: Driver): Promise<void> {
  await openPanel(driver);
  await typeText(driver, SUGGESTION);
  await waitForDropdown(driver);
  await waitForHighlight(driver);
  const problems = [...(await gridProblems(driver)), ...(await highlightProblems(driver))];
  if (problems.length > 0) {
    throw new Error(`with the suggestion list open: ${problems.join('; ')}`);
  }
  await writeBounds(driver, SHORT);
  const capped = await cappedProblems(driver);
  if (capped.length > 0) {
    throw new Error(capped.join('; '));
  }
  await driver.press('Escape');
  await waitPanelGone(driver);
  const closed = await closedProblems(driver);
  if (closed.length > 0) {
    throw new Error(`after Escape: ${closed.join('; ')}`);
  }
}

async function enterPart(driver: Driver): Promise<void> {
  await openPanel(driver);
  await driver.evaluate(`document.querySelector(${JSON.stringify(INPUT)})?.select()`);
  await typeText(driver, SUBMIT);
  try {
    await driver.waitFor(`document.querySelector(${JSON.stringify(INPUT)})?.value === ${JSON.stringify(SUBMIT)}`, 3000);
  } catch {
    const value = await driver.evaluate<string>(`document.querySelector(${JSON.stringify(INPUT)})?.value ?? ''`);
    throw new Error(`the address field reads ${JSON.stringify(value)} instead of ${JSON.stringify(SUBMIT)}`);
  }
  await driver.press('Enter');
  const deadline = Date.now() + NAVIGATE_WAIT_MS;
  while (!onTarget(await activeUrl(driver))) {
    if (Date.now() > deadline) {
      throw new Error(`the active tab did not reach ${TARGET}; it is ${await activeUrl(driver)}`);
    }
    await pause(POLL_MS);
  }
}

const scenario: Scenario = {
  name: 'address edit popup keeps the native dropdown unclipped and driven by the keyboard',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const original = await readBounds(driver);
      try {
        await keyboardPart(driver);
        await enterPart(driver);
      } finally {
        await closePanel(driver);
        await writeBounds(driver, original).catch(() => undefined);
      }
    });
  },
};

export default scenario;
