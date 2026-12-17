import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'the bar widened by the pointer shows the three rows in their full form',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      await bar.expectCompact();
      await driver.hover(driver.selector('tabBar'));
      await bar.waitWide();
      await bar.expectFull();
    }),
};

export default scenario;
