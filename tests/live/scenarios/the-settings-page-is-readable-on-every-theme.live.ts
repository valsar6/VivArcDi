import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { settlePage, vivaldiThemeWears, VIVARCDI_THEMES, waitForPageColors, windowWears, withSettingsPage } from './settingsColors.js';
import { measureContrast } from './settingsContrast.js';
import { openSettingsSection } from './settingsPage.js';
import { PALETTE_SKIN, setTheme, storedSkinText, VIVALDI_SKIN, withStoredSkin, withThemeCatalog } from './vivaldiSkin.js';

const SKINS = [
  { skin: PALETTE_SKIN, wears: windowWears },
  { skin: VIVALDI_SKIN, wears: vivaldiThemeWears },
];
const SECTIONS = ['themes', 'features', 'import-from-arc', 'troubleshooting'];
const NEEDED = ['text', 'icon', 'ring', 'switch', 'knob', 'wave'];

async function problemsOf(driver: Driver, where: string): Promise<string[]> {
  const problems: string[] = [];
  const measured = new Set<string>();
  for (const section of SECTIONS) {
    await openSettingsSection(driver, section);
    await settlePage(driver);
    const reading = await measureContrast(driver);
    Object.keys(reading.counts).forEach((kind) => measured.add(kind));
    problems.push(...reading.problems.map((problem) => `${where}, ${section}: ${problem}`));
  }
  const missing = NEEDED.filter((kind) => !measured.has(kind));
  return missing.length === 0 ? problems : [...problems, `${where}: the page shows no ${missing.join(', no ')} to measure`];
}

const scenario: Scenario = {
  name: 'the settings page is readable on every theme',
  spec: '124',
  run: (driver) =>
    withThemeCatalog(driver, async () => {
      const problems: string[] = [];
      for (const { skin, wears } of SKINS) {
        await withStoredSkin(driver, storedSkinText(skin), () =>
          withSettingsPage(driver, async () => {
            for (const theme of VIVARCDI_THEMES) {
              const where = `${theme} with the ${skin} skin`;
              await setTheme(driver, theme);
              await waitForPageColors(driver, () => wears(driver), where);
              problems.push(...(await problemsOf(driver, where)));
            }
          }),
        );
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
