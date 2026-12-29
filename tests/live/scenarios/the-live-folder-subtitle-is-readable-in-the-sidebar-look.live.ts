import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { LIVE_FOLDER_THEMES, readSubtitleRow, subtitleProblems } from './liveFolderSubtitle.js';
import { channelsOf, nextFrames, opaque, readSkin, waitForPalette, withTheme } from './vivaldiSkin.js';

const scenario: Scenario = {
  name: 'the Live Folder subtitle is readable in the sidebar look',
  spec: '120',
  run: async (driver) => {
    for (const [theme, palette] of LIVE_FOLDER_THEMES) {
      await withTheme(driver, theme, async () => {
        await waitForPalette(driver, palette);
        await nextFrames(driver);
        const skin = await readSkin(driver);
        const reading = await readSubtitleRow(driver);
        const problems = subtitleProblems(theme, reading, opaque(channelsOf(skin.resolved.space)));
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      });
    }
  },
};

export default scenario;
