import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { HEADER, NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'a click on the compact space header collapses and expands the space and turns the chevron',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      const before = await bar.header();
      await driver.click(HEADER);
      try {
        await bar.waitNarrow();
        await bar.waitHeader((header) => header.collapsed !== before.collapsed && header.turned !== before.turned);
      } finally {
        await driver.click(HEADER);
        await bar.waitNarrow();
      }
      await bar.waitHeader((header) => header.collapsed === before.collapsed && header.turned === before.turned);
    }),
};

export default scenario;
