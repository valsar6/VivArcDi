import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { DARK_THEME, LIGHT_THEME, readSkin, skinProblems, storedSkinText, VIVALDI_SKIN, waitForPalette, withStoredSkin, withTheme } from './vivaldiSkin.js';

const scenario: Scenario = {
  name: 'the vivaldi skin takes the colors of the theme',
  spec: '120',
  run: async (driver) => {
    for (const theme of [LIGHT_THEME, DARK_THEME]) {
      await withTheme(driver, theme, () =>
        withStoredSkin(driver, storedSkinText(VIVALDI_SKIN), async () => {
          await waitForPalette(driver, VIVALDI_SKIN);
          const problems = skinProblems(await readSkin(driver), theme);
          if (problems.length > 0) {
            throw new Error(problems.join('; '));
          }
        }),
      );
    }
  },
};

export default scenario;
