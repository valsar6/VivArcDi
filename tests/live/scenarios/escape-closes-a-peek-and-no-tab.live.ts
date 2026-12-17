import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectClosedWithTabs, PEEK_SPEC, withPeek } from './peekLab.js';

const scenario: Scenario = {
  name: 'escape closes a peek and no tab',
  spec: PEEK_SPEC,
  run: (driver) =>
    withPeek(driver, async ({ sourceId, tabsBefore }) => {
      await driver.evaluate(`document.activeElement?.blur()`);
      await driver.press('Escape');
      await expectClosedWithTabs(driver, [...tabsBefore, sourceId]);
    }),
};

export default scenario;
