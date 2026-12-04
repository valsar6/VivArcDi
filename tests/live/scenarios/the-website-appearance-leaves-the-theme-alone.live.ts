import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { choose, withAppearancePage } from './websiteAppearance.js';

const THEME_PREF = 'vivaldi.themes.current';

const UNSAFE_JS_CHAR_MAP: Record<string, string> = {
  '<': '\\u003C',
  '>': '\\u003E',
  '/': '\\u002F',
  '\\': '\\\\',
  '\b': '\\b',
  '\f': '\\f',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  '\0': '\\0',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

function escapeUnsafeJsChars(str: string): string {
  return str.replace(/[<>/\\\b\f\n\r\t\0\u2028\u2029]/g, (ch) => UNSAFE_JS_CHAR_MAP[ch] ?? ch);
}

function readTheme(driver: Driver): Promise<string> {
  const pref = escapeUnsafeJsChars(JSON.stringify(THEME_PREF));
  return driver.evaluate<string>(`new Promise((resolve) => vivaldi.prefs.get(${pref}, (result) => resolve(result?.value)))`);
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
