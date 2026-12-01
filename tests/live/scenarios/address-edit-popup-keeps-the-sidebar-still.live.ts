import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePanel, openPanel, rectProblems } from './addressEdit.js';
import { hoverNarrowBar, inPlacement, movedRects, PLACEMENTS, rectOf, scrollColumn, scrollDiffers, scrollState, sidebarRects, withLongList } from './addressPopups.js';

const OFFSET = 30;

async function checkStill(driver: Driver): Promise<void> {
  await scrollColumn(driver, OFFSET);
  await hoverNarrowBar(driver);
  const before = await sidebarRects(driver);
  const toolbarBefore = await rectOf(driver, driver.selector('addressToolbar'));
  const scrollBefore = await scrollState(driver);
  const problems: string[] = [];
  try {
    await openPanel(driver);
    problems.push(...movedRects(before, await sidebarRects(driver)));
    problems.push(...rectProblems('toolbar', toolbarBefore, await rectOf(driver, driver.selector('addressToolbar'))));
    problems.push(...scrollDiffers(scrollBefore, await scrollState(driver)));
  } finally {
    await closePanel(driver);
  }
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
}

const scenario: Scenario = {
  name: 'address edit popup keeps the sidebar still',
  spec: '082',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          await inPlacement(driver, placement, async () => checkStill(driver));
        }
      });
    });
  },
};

export default scenario;
