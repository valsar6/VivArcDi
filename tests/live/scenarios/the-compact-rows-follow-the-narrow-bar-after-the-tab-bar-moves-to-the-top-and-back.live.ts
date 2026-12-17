import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { movePosition } from './popupWindows.js';
import { NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'the compact rows follow the narrow bar after the tab bar moves to the top and back',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      await bar.expectCompact();
      await movePosition(driver, 'top');
      await movePosition(driver, 'left');
      await bar.waitNarrow();
      await bar.expectCompact().catch((error: unknown) => {
        throw new Error(`after the tab bar went to the top and back: ${error instanceof Error ? error.message : String(error)}`);
      });
    }),
};

export default scenario;
