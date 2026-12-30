import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { waitForPageColors, windowWears, withSettingsPage } from './settingsColors.js';
import { DARK_THEME, LIGHT_THEME, setTheme, withThemeCatalog } from './vivaldiSkin.js';

const TONES = { [LIGHT_THEME]: 'light', [DARK_THEME]: 'dark' };

const scenario: Scenario = {
  name: 'the settings page wears the colors of the window',
  spec: '124',
  run: (driver) =>
    withThemeCatalog(driver, async () => {
      for (const [theme, tone] of Object.entries(TONES)) {
        await setTheme(driver, theme);
        await withSettingsPage(driver, async () => {
          const { colored, worn } = await waitForPageColors(driver, () => windowWears(driver), theme);
          if (colored !== tone) {
            throw new Error(`${theme}: the page is ${String(colored)}, not ${tone}`);
          }
          if (!worn.image.includes('gradient')) {
            throw new Error(`${theme}: neither the window nor the page shows the gradient of the theme: ${JSON.stringify(worn)}`);
          }
        });
      }
    }),
};

export default scenario;
