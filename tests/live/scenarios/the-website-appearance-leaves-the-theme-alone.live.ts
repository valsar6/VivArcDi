import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { choose, withAppearancePage } from './websiteAppearance.js';

const THEME_PREF = 'vivaldi.themes.current';

function readTheme(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(THEME_PREF)}, (result) => resolve(result?.value)))`);
}

const scenario: Scenario = {
  name: 'the website appearance leaves the theme alone',
  spec: '089',
  run: async (driver) => {
    const theme = await readTheme(driver);
    await withAppearancePage(driver, async () => {
      for (const [choice, value] of [['dark', 2], ['light', 1], ['auto', 0]] as const) {
        await choose(driver, choice, value);
        const now = await readTheme(driver);
        if (now !== theme) {
          throw new Error(`choosing ${choice} changed the theme from ${theme} to ${now}`);
        }
      }
    });
  },
};

export default scenario;
