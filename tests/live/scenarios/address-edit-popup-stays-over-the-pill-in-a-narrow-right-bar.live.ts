import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, closePanel, openPanel } from './addressEdit.js';
import { inPlacement, rectOf } from './addressPopups.js';
import { barWidth, keepingBarWidth } from './compactBar.js';
import { failOn } from './openAddress.js';
import { MARGIN, insideProblems, windowSize } from './popupWindows.js';
import { settleLayout } from './waits.js';

const WIDTHS = [340, 356, 360];
const WIDTH_TOLERANCE = 1;
const NEAR = 4;

async function dragRightBarTo(driver: Driver, width: number): Promise<void> {
  const bar = driver.selector('tabBar');
  const edge = `${bar} .SlideBar`;
  const grab = await driver.centre(edge);
  const wide = await barWidth(driver);
  await driver.dragToPoint(edge, { x: grab.x + wide - width, y: grab.y });
  await settleLayout(driver);
  const got = await barWidth(driver);
  if (Math.abs(got - width) > WIDTH_TOLERANCE) {
    throw new Error(`dragging the bar to ${width} px left it ${got.toFixed(1)} px wide`);
  }
}

async function checkAt(driver: Driver, width: number): Promise<void> {
  await dragRightBarTo(driver, width);
  try {
    const pill = await openPanel(driver);
    const panel = await rectOf(driver, PANEL);
    const size = await windowSize(driver);
    const problems = [...insideProblems(panel, size), ...insideProblems(await rectOf(driver, INFO), size)];
    const clamped = Math.abs(panel.right - (size.width - MARGIN)) <= 1;
    if (Math.abs(panel.right - pill.right) > NEAR && !clamped) {
      problems.push(`the panel ends at ${panel.right.toFixed(1)}, the pill at ${pill.right.toFixed(1)}`);
    }
    failOn(problems, `with a right bar ${width} px wide`);
  } finally {
    await closePanel(driver);
  }
}

const scenario: Scenario = {
  name: 'address edit popup stays over the pill in a narrow right bar',
  spec: '082',
  run: async (driver) => {
    await keepingBarWidth(driver, () =>
      withAddressInTabBar(driver, () =>
        inPlacement(driver, 'right', async () => {
          for (const width of WIDTHS) {
            await checkAt(driver, width);
          }
        }),
      ),
    );
  },
};

export default scenario;
