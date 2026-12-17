import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAutoHide } from './autoHide.js';
import { columnProblems, expectNoProblems, movedProblems, readPlacement, withFolderSection } from './folderPlacement.js';

const scenario: Scenario = {
  name: 'the folders section stays in place when the sidebar is toggled',
  spec: '009',
  run: async (driver) => {
    await withFolderSection(driver, async () => {
      const before = await readPlacement(driver);
      await withAutoHide(driver, async () => {
        const hidden = await readPlacement(driver);
        expectNoProblems([...columnProblems(hidden), ...movedProblems(before, hidden, 'with auto-hide')], 'after the sidebar was set to auto-hide');
      });
      const shown = await readPlacement(driver);
      expectNoProblems([...columnProblems(shown), ...movedProblems(before, shown, 'with the sidebar shown again')], 'after the sidebar was shown again');
    });
  },
};

export default scenario;
