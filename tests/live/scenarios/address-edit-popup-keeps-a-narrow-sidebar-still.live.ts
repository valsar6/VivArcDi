import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { barWidth, dragBarTo } from './compactBar.js';
import { closePanel, openPanel, panelPlace, rectProblems } from './addressEdit.js';
import { movedRects, rectOf, sidebarRects } from './addressPopups.js';

const WIDTHS = [190, 243, 360];
const WIDTH_TOLERANCE = 4;
const NARROWEST = 190;

async function checkAt(driver: Driver, width: number): Promise<void> {
  const group = `${TAB_BAR_FIELD} ${GROUP}`;
  const column = await rectOf(driver, driver.selector('tabsContainer'));
  const sidebarBefore = await sidebarRects(driver);
  const groupBefore = await rectOf(driver, group);
  const problems: string[] = [];
  try {
    const pill = await openPanel(driver);
    const place = await panelPlace(driver, pill);
    problems.push(...movedRects(sidebarBefore, await sidebarRects(driver)));
    const panelWidth = place.panel.right - place.panel.left;
    const columnWidth = column.right - column.left;
    if (width <= NARROWEST && panelWidth <= columnWidth) {
      problems.push(`at ${width} px the panel is ${Math.round(panelWidth)} px wide, not wider than the ${Math.round(columnWidth)} px sidebar`);
    }
  } finally {
    await closePanel(driver);
  }
  problems.push(...rectProblems('group of address actions', groupBefore, await rectOf(driver, group)));
  if (problems.length > 0) {
    throw new Error(`with a bar ${width} px wide: ${problems.join('; ')}`);
  }
}

const scenario: Scenario = {
  name: 'address edit popup keeps a narrow sidebar still',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      try {
        await driver.waitForElement(`${TAB_BAR_FIELD} ${GROUP}`);
      } catch {
        throw new Error('the group of address actions is not drawn');
      }
      const original = await barWidth(driver);
      try {
        for (const width of WIDTHS) {
          const got = await dragBarTo(driver, width);
          if (Math.abs(got - width) > WIDTH_TOLERANCE) {
            throw new Error(`dragging the bar to ${width} px left it ${Math.round(got)} px wide`);
          }
          await checkAt(driver, width);
        }
      } finally {
        await dragBarTo(driver, Math.round(original)).catch(() => 0);
      }
    });
  },
};

export default scenario;
