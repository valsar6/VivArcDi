import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { INFO, closePanel, openPanel, pageHasFocus, rectProblems, styleOf, toolbarHeight, waitPanelGone } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { TOLERANCE } from './column.js';
import { clickOutside } from './popupWindows.js';

const OURS = `[data-vivarcdi-popup], ${INFO}`;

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

const scenario: Scenario = {
  name: 'address edit popup closes and the pill returns without a jump',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const before = await resting(driver);
      try {
        await byOutside(driver, before);
        await byEscape(driver, before);
      } finally {
        await closePanel(driver);
      }
    });
  },
};

export default scenario;
