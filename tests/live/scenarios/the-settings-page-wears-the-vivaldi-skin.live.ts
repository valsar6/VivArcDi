import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { vivaldiThemeWears, waitForPageColors, withSettingsPage } from './settingsColors.js';
import { SETTINGS_PATH } from './settingsPage.js';
import { DARK_THEME, LIGHT_THEME, PALETTE_SKIN, setTheme, storedSkinText, VIVALDI_SKIN, waitForPalette, withStoredSkin, withThemeCatalog } from './vivaldiSkin.js';

const SWITCH = '#themes [role="switch"]';

const scenario: Scenario = {
  name: 'the settings page wears the vivaldi skin',
  spec: '124',
  run: (driver) =>
    withThemeCatalog(driver, () =>
      withStoredSkin(driver, storedSkinText(PALETTE_SKIN), async () => {
        await setTheme(driver, LIGHT_THEME);
        await withSettingsPage(driver, async () => {
          await driver.clickInTab(SETTINGS_PATH, SWITCH);
          await waitForPalette(driver, VIVALDI_SKIN);
          const light = await waitForPageColors(driver, () => vivaldiThemeWears(driver), LIGHT_THEME);
          await setTheme(driver, DARK_THEME);
          const dark = await waitForPageColors(driver, () => vivaldiThemeWears(driver), DARK_THEME);
          if (light.worn.ground === dark.worn.ground) {
            throw new Error(`the page shows ${light.worn.ground} on both themes`);
          }
        });
      }),
    ),
};

export default scenario;
