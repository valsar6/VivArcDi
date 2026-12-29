import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, TRANSLATE_BUTTON, withAddressInTabBar } from './addressActions.js';
import { gridHits } from './addressEdit.js';
import { closePopup, hiddenReason, rectOf, waitStill } from './addressPopups.js';
import { dragBarTo, keepingBarWidth } from './compactBar.js';
import { insideProblems, windowSize } from './popupWindows.js';
import { TRANSLATE_POPUP, openTranslatePage, startTranslatePage } from './translatePage.js';

const WIDTH = 190;
const WIDTH_TOLERANCE = 4;
const VISIBLE_WAIT_MS = 3000;
const POPUP_WAIT_MS = 3000;
const GONE_WAIT_MS = 3000;
const BUTTON = `${TAB_BAR_FIELD} ${GROUP} ${TRANSLATE_BUTTON}`;

async function waitForButton(driver: Driver): Promise<void> {
  const expression = `(() => {
    const button = document.querySelector(${JSON.stringify(BUTTON)});
    if (!button) return false;
    const style = getComputedStyle(button);
    const box = button.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
  })()`;
  try {
    await driver.waitFor(expression, VISIBLE_WAIT_MS);
  } catch (error) {
    throw new Error(`the Translate button is not visible in the ${WIDTH} px sidebar`, { cause: error });
  }
}

async function openDialog(driver: Driver): Promise<void> {
  await waitForButton(driver);
  await driver.click(BUTTON);
  try {
    await driver.waitFor(`document.querySelector(${JSON.stringify(TRANSLATE_POPUP)}) !== null`, POPUP_WAIT_MS);
  } catch (error) {
    throw new Error(`the translate dialog did not open from the address bar in the ${WIDTH} px sidebar`, { cause: error });
  }
  await waitStill(driver, TRANSLATE_POPUP);
}

async function dialogProblems(driver: Driver): Promise<string[]> {
  const hidden = await hiddenReason(driver, TRANSLATE_POPUP);
  if (hidden !== null) {
    return [hidden];
  }
  const dialog = await rectOf(driver, TRANSLATE_POPUP);
  const size = await windowSize(driver);
  const grid = await gridHits(driver, TRANSLATE_POPUP);
  const problems = [...insideProblems(dialog, size)];
  if (grid.total === 0 || grid.hits !== grid.total) {
    problems.push(`only ${grid.hits} of ${grid.total} points of the translate dialog hit the dialog`);
  }
  return problems;
}

async function closeDialog(driver: Driver): Promise<void> {
  await closePopup(driver);
  const gone = await driver.waitFor(`!document.querySelector(${JSON.stringify(TRANSLATE_POPUP)})`, GONE_WAIT_MS).then(() => true, () => false);
  if (!gone) {
    await driver.click(driver.selector('tabStrip')).catch(() => undefined);
    await driver.waitFor(`!document.querySelector(${JSON.stringify(TRANSLATE_POPUP)})`, GONE_WAIT_MS).catch(() => undefined);
  }
}

const scenario: Scenario = {
  name: 'the translate dialog is visible from the address bar',
  spec: '119',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        await keepingBarWidth(driver, async () => {
          const got = await dragBarTo(driver, WIDTH);
          if (Math.abs(got - WIDTH) > WIDTH_TOLERANCE) {
            throw new Error(`dragging the bar to ${WIDTH} px left it ${Math.round(got)} px wide`);
          }
          try {
            await openDialog(driver);
            const problems = await dialogProblems(driver);
            if (problems.length > 0) {
              throw new Error(problems.join('; '));
            }
          } finally {
            await closeDialog(driver);
          }
        });
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
