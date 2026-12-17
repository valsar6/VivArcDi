import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { columnProblems, expectNoProblems, movedProblems, readPlacement, withFolderSection } from './folderPlacement.js';
import { readBounds, writeBounds } from './popupWindows.js';

const SIZES = [
  { width: 1000, height: 700, state: 'normal' },
  { width: 760, height: 560, state: 'normal' },
  { width: 900, height: 620, state: 'normal' },
];

const scenario: Scenario = {
  name: 'the folders section stays in place when the window is resized',
  spec: '009',
  run: async (driver) => {
    const original = await readBounds(driver);
    try {
      await withFolderSection(driver, async () => {
        await writeBounds(driver, SIZES[0] ?? original);
        const before = await readPlacement(driver);
        for (const size of SIZES.slice(1)) {
          await writeBounds(driver, size);
          const after = await readPlacement(driver);
          expectNoProblems([...columnProblems(after), ...movedProblems(before, after, `at ${size.width}x${size.height}`)], `after a resize to ${size.width}x${size.height}`);
        }
      });
    } finally {
      await writeBounds(driver, original);
    }
  },
};

export default scenario;
