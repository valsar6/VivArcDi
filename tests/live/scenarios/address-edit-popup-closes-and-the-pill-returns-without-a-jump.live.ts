import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, staleAddresses, withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, closePanel, openPanel, pageHasFocus, rectProblems, styleOf, toolbarHeight, waitPanelGone } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { TOLERANCE, openTabs } from './column.js';
import { SEARCH_ICON, typeForSuggestions, visitPages } from './openAddress.js';
import { clickInPage, clickOutside } from './popupWindows.js';

const OURS = `[data-vivarcdi-popup], ${INFO}, ${SEARCH_ICON}`;
const STRIP_TABS = 20;
const BELOW_PANEL = 40;
const ADDRESS_WAIT_MS = 1000;

interface Resting {
  field: Rect;
  fieldStyle: string;
  toolbarStyle: string;
  toolbarHeight: number;
}

async function resting(driver: Driver): Promise<Resting> {
  return {
    field: await rectOf(driver, TAB_BAR_FIELD),
    fieldStyle: await styleOf(driver, TAB_BAR_FIELD),
    toolbarStyle: await styleOf(driver, driver.selector('addressToolbar')),
    toolbarHeight: await toolbarHeight(driver),
  };
}

async function afterClose(driver: Driver, before: Resting): Promise<string[]> {
  const problems = [...rectProblems('address field', before.field, await rectOf(driver, TAB_BAR_FIELD))];
  if ((await styleOf(driver, TAB_BAR_FIELD)) !== before.fieldStyle) {
    problems.push('the address field kept an inline style after close');
  }
  if ((await styleOf(driver, driver.selector('addressToolbar'))) !== before.toolbarStyle) {
    problems.push('the toolbar kept an inline style after close');
  }
  if (Math.abs((await toolbarHeight(driver)) - before.toolbarHeight) > TOLERANCE) {
    problems.push('the toolbar height did not return after close');
  }
  const ours = await driver.evaluate<number>(`document.querySelectorAll(${JSON.stringify(OURS)}).length`);
  if (ours > 0) {
    problems.push(`${ours} element(s) of ours remained after close`);
  }
  const dropdown = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(driver.selector('omniDropdown'))}) !== null`);
  if (dropdown) {
    problems.push("Vivaldi's suggestion list remained after close");
  }
  return problems;
}

async function byOutside(driver: Driver, before: Resting): Promise<void> {
  await openPanel(driver);
  await clickOutside(driver, 'page');
  await waitPanelGone(driver);
  const problems = await afterClose(driver, before);
  if (problems.length > 0) {
    throw new Error(`after an outside press: ${problems.join('; ')}`);
  }
}

async function byEscape(driver: Driver, before: Resting): Promise<void> {
  await openPanel(driver);
  await driver.press('Escape');
  await waitPanelGone(driver);
  const problems = await afterClose(driver, before);
  if (!(await pageHasFocus(driver))) {
    problems.push('the focus did not go to the page after Escape');
  }
  if (problems.length > 0) {
    throw new Error(`after Escape: ${problems.join('; ')}`);
  }
}

async function pressStrip(driver: Driver): Promise<void> {
  const panel = await rectOf(driver, PANEL);
  const strip = driver.selector('tabStrip');
  const { left, right, top } = await rectOf(driver, strip);
  const list = await rectOf(driver, driver.selector('omniDropdown'));
  const point = { x: (left + right) / 2, y: Math.max(panel.bottom, list.bottom, top) + BELOW_PANEL };
  const onStrip = await driver.evaluate<boolean>(
    `document.elementFromPoint(${point.x}, ${point.y})?.closest(${JSON.stringify(strip)}) != null`,
  );
  if (!onStrip) {
    throw new Error(`the tab strip is not at ${JSON.stringify(point)}, under the open address`);
  }
  await driver.clickAt(point);
}

async function backToFirstTab(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const [first] = (await chrome.tabs.query({ currentWindow: true })).sort((one, other) => one.id - other.id);
    await chrome.tabs.update(first.id, { active: true });
    return true;
  })()`);
}

interface Leaving {
  how: string;
  leave: (driver: Driver) => Promise<void>;
  focusesPage?: boolean;
}

const LEAVINGS: Leaving[] = [
  { how: 'a press over the page', leave: (driver) => clickOutside(driver, 'page') },
  { how: 'a press in the page', leave: clickInPage },
  { how: 'Tab', leave: (driver) => driver.press('Tab') },
  { how: 'a press on the strip', leave: pressStrip },
  { how: 'Escape', leave: (driver) => driver.press('Escape'), focusesPage: true },
];

async function withList(driver: Driver, before: Resting, { how, leave, focusesPage }: Leaving): Promise<string[]> {
  await openPanel(driver);
  await typeForSuggestions(driver);
  await leave(driver);
  await waitPanelGone(driver).catch((error: unknown) => {
    throw new Error(`after ${how} with the list open: ${String(error)}`, { cause: error });
  });
  const problems = await afterClose(driver, before);
  if (focusesPage === true && !(await pageHasFocus(driver))) {
    problems.push('the focus did not go to the page');
  }
  return problems.map((problem) => `after ${how} with the list open: ${problem}`);
}

async function typedTextLeft(driver: Driver, how: string): Promise<string[]> {
  const deadline = Date.now() + ADDRESS_WAIT_MS;
  let stale = await staleAddresses(driver);
  while (stale.length > 0 && Date.now() < deadline) {
    stale = await staleAddresses(driver);
  }
  return stale.length === 0 ? [] : [`after ${how}: the typed text stayed in the address: ${JSON.stringify(stale)}`];
}

async function leaveWithList(driver: Driver): Promise<void> {
  await visitPages(driver);
  await openTabs(driver, STRIP_TABS);
  const before = await resting(driver);
  const problems: string[] = [];
  for (const leaving of LEAVINGS) {
    problems.push(...(await withList(driver, before, leaving)));
    await backToFirstTab(driver);
    problems.push(...(await typedTextLeft(driver, leaving.how)));
  }
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
}

const scenario: Scenario = {
  name: 'address edit popup closes and the pill returns without a jump',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const before = await resting(driver);
      try {
        await byOutside(driver, before);
        await byEscape(driver, before);
        await leaveWithList(driver);
      } finally {
        await closePanel(driver);
      }
    });
  },
};

export default scenario;
