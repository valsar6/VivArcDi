import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { containerSelector, expectClosedWithTabs, PEEK_SPEC, withPeek } from './peekLab.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const OUTSIDE_MARGIN_PX = 4;

const scenario: Scenario = {
  name: 'a click outside a peek closes it and no tab',
  spec: PEEK_SPEC,
  run: (driver) =>
    withPeek(driver, async ({ sourceId, tabsBefore }) => {
      const area = await driver.evaluate<{ x: number; y: number }>(
        `(() => { const box = document.querySelector(${quoteForJavaScriptSource(containerSelector(driver))}).getBoundingClientRect(); return { x: box.x, y: box.y }; })()`,
      );
      await driver.clickAt({ x: area.x + OUTSIDE_MARGIN_PX, y: area.y + OUTSIDE_MARGIN_PX });
      await expectClosedWithTabs(driver, [...tabsBefore, sourceId]);
    }),
};

export default scenario;
