import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { NARROW_PREF, setPref } from './compactBar.js';
import { NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'with the setting off the space header and new tab rows are full and the archive footer shows its icon',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      await bar.expectCompact();
      await setPref(driver, NARROW_PREF, false);
      await bar.waitWide();
      await bar.expectFull();
    }),
};

export default scenario;
