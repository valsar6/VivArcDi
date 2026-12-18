import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { HEADER, NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'a click on the compact space header collapses and expands the space and turns the chevron',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      const toggle = async (): Promise<void> => {
        await driver.hover(driver.selector('tabBar'));
        await bar.waitWide();
        await driver.click(HEADER);
      };
      const before = await bar.header();
      await toggle();
      try {
        await bar.waitNarrow();
        await bar.waitHeader((header) => header.collapsed !== before.collapsed && header.turned !== before.turned);
      } finally {
        await toggle();
        await bar.waitNarrow();
      }
      await bar.waitHeader((header) => header.collapsed === before.collapsed && header.turned === before.turned);
    }),
};

export default scenario;
