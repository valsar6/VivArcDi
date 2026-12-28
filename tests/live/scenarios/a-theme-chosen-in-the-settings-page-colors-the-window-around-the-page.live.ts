import { readFileSync } from 'node:fs';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, SETTINGS_PATH, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';

const CATALOG = new URL('../../../installer/vivarcdi/theme.json', import.meta.url);
const USER_THEMES = 'vivaldi.themes.user';
const CURRENT_THEME = 'vivaldi.themes.current';
const SCHEDULE = 'vivaldi.theme.schedule.enabled';
const CHANGED = [USER_THEMES, SCHEDULE, CURRENT_THEME];
const CLEAR = 'rgba(0, 0, 0, 0)';
const GRADIENT_THEMES = ['vivarcdi-light', 'vivarcdi-dark'];

interface Paint { image: string; color: string }
interface Window { frame: number; root: Paint; ends: Paint[]; address: Paint; schedule: string }

function read(driver: Driver, key: string): Promise<unknown> {
  return driver.evaluate(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(key)}, (result) => resolve(result?.value)))`);
}

function write(driver: Driver, key: string, value: unknown): Promise<unknown> {
  return driver.evaluate(`vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(key)}, value: ${JSON.stringify(value)} })`);
}

function readWindow(driver: Driver): Promise<Window> {
  return driver.evaluate<Window>(`(async () => {
    const paint = (element) => { const style = getComputedStyle(element); return { image: style.backgroundImage, color: style.backgroundColor }; };
    const page = document.querySelector('.webpageview.active').getBoundingClientRect();
    return {
      frame: innerWidth - page.right,
      root: paint(document.querySelector('#browser')),
      ends: [...document.querySelectorAll('[data-vivarcdi-fixed-top], [data-vivarcdi-fixed-bottom]')].map(paint),
      address: paint(document.querySelector('.mainbar')),
      schedule: await new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(SCHEDULE)}, (result) => resolve(result?.value))),
    };
  })()`);
}

async function chooseTheme(driver: Driver, theme: string): Promise<void> {
  const card = `#themes button[data-vivarcdi-card="${theme}"]`;
  await driver.clickInTab(SETTINGS_PATH, card);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(`#browser.theme-id-${theme}[data-vivarcdi-gradient]`)})`);
}

function check(theme: string, { frame, root, ends, address, schedule }: Window): void {
  const results: Array<[boolean, string]> = [
    [schedule === 'off', `the theme schedule is ${schedule}`],
    [frame > 0, 'the page reaches the edge of the window'],
    [root.image.includes('gradient'), `the window shows ${root.image}`],
    [ends.length > 0 && ends.every((end) => end.image === root.image), `the ends of the sidebar show ${JSON.stringify(ends)}`],
    [address.image === 'none' && address.color === CLEAR, `the address bar shows ${JSON.stringify(address)}`],
  ];
  const problems = results.filter(([passed]) => !passed).map(([, problem]) => problem);
  if (problems.length > 0) {
    throw new Error(`${theme}: ${problems.join('; ')}`);
  }
}

const scenario: Scenario = {
  name: 'a theme chosen in the settings page colors the window around the page',
  spec: '029',
  run: async (driver) => {
    const before = await Promise.all(CHANGED.map((key) => read(driver, key)));
    const { themes } = JSON.parse(readFileSync(CATALOG, 'utf8')) as { themes: unknown[] };
    try {
      await write(driver, USER_THEMES, themes);
      await write(driver, SCHEDULE, 'system');
      await pressSettingsShortcut(driver);
      await waitForSettingsContent(driver, await waitForSettingsTab(driver));
      for (const theme of GRADIENT_THEMES) {
        await chooseTheme(driver, theme);
        check(theme, await readWindow(driver));
      }
    } finally {
      for (const [index, key] of CHANGED.entries()) {
        await write(driver, key, before[index]);
      }
      await closeSettingsTabs(driver);
    }
  },
};

export default scenario;
