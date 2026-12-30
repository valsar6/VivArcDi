import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel, rectProblems } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import { PANEL_RADIUS, ROW_HEIGHT, ROW_TOLERANCE, failOn, isDrawn } from './openAddress.js';

const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

const loadingCounter = (driver: Driver): string => driver.selector('pageLoadTicker');

function cornersOf(driver: Driver): Promise<number[]> {
  return driver.evaluate<number[]>(`(() => {
    const style = getComputedStyle(document.querySelector(${quoteForJavaScriptSource(PANEL)}));
    return ${JSON.stringify(CORNERS)}.map((corner) => parseFloat(style['border' + corner + 'Radius']) || 0);
  })()`);
}

async function shapeProblems(driver: Driver): Promise<string[]> {
  const problems: string[] = [];
  const corners = await cornersOf(driver);
  if (corners.some((corner) => corner !== PANEL_RADIUS)) {
    problems.push(`its corners have a radius of ${corners.join(', ')} px, not ${PANEL_RADIUS}`);
  }
  const { top, bottom } = await rectOf(driver, PANEL);
  if (Math.abs(bottom - top - ROW_HEIGHT) > ROW_TOLERANCE) {
    problems.push(`its row is ${(bottom - top).toFixed(1)} px high, not ${ROW_HEIGHT}`);
  }
  if (await driver.evaluate<boolean>(`document.querySelector(${quoteForJavaScriptSource(loadingCounter(driver))}).checkVisibility()`)) {
    problems.push("Vivaldi's loading counter is not hidden");
  }
  if (!(await isDrawn(driver, PANEL))) {
    problems.push('it is not drawn');
  }
  return problems;
}

const scenario: Scenario = {
  name: 'the open address panel is round and tall',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      if (!(await driver.exists(loadingCounter(driver)))) {
        throw new Error(`Vivaldi draws no loading counter (${loadingCounter(driver)}), so the check would prove nothing`);
      }
      const toolbar = driver.selector('addressToolbar');
      const column = driver.selector('tabsContainer');
      const before = { toolbar: await rectOf(driver, toolbar), column: await rectOf(driver, column) };
      try {
        await openPanel(driver);
        failOn([
          ...(await shapeProblems(driver)),
          ...rectProblems('toolbar', before.toolbar, await rectOf(driver, toolbar)),
          ...rectProblems('column', before.column, await rectOf(driver, column)),
        ], 'the open address');
      } finally {
        await closePanel(driver);
      }
    });
  },
};

export default scenario;
