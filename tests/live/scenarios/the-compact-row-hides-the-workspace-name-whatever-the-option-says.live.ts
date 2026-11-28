import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { applyPref, CompactBar, getPref, SHOW_NAME_PREF } from './compactBar.js';

const scenario: Scenario = {
  name: 'the compact row hides the workspace name whatever the option says',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      const original = await getPref<boolean>(driver, SHOW_NAME_PREF);
      try {
        for (const value of [true, false]) {
          await applyPref(driver, SHOW_NAME_PREF, value);
          await bar.expectOnlyTheIcon().catch((error: unknown) => {
            throw new Error(`with ${SHOW_NAME_PREF} ${value}: ${error instanceof Error ? error.message : String(error)}`);
          });
        }
      } finally {
        await applyPref(driver, SHOW_NAME_PREF, original);
      }
    }),
};

export default scenario;
