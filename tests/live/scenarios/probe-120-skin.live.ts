import { readFileSync } from 'node:fs';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, readSettingsPage, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';

const CATALOG = new URL('../../../installer/vivarcdi/theme.json', import.meta.url);
const THEMES = ['Vivaldi1', 'Vivaldi2', 'vivarcdi-light', 'vivarcdi-dark'];
const NAMES = [
  '--colorBg',
  '--colorBgIntense',
  '--colorBgLight',
  '--colorBgDark',
  '--colorFg',
  '--colorAccentBg',
  '--colorWindowBg',
  '--colorHighlightBg',
];
const PROBE_KEY = 'vivarcdi.probe120';
const CURRENT = 'vivaldi.themes.current';
const USER = 'vivaldi.themes.user';
const SCHEDULE = 'vivaldi.theme.schedule.enabled';

const SNAPSHOT_CODE = `(() => {
  const names = ${JSON.stringify(NAMES)};
  const browser = document.querySelector('#browser');
  const root = document.documentElement;
  const read = (style) => Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
  const inline = (element) => Object.fromEntries(names.map((name) => [name, element.style.getPropertyValue(name)]).filter((entry) => entry[1] !== ''));
  const style = getComputedStyle(browser);
  return {
    classes: [...browser.classList].filter((name) => name.includes('theme') || name.includes('color')).join(' '),
    inlineBrowser: inline(browser),
    inlineRoot: inline(root),
    browser: read(style),
    root: read(getComputedStyle(root)),
    bg: style.backgroundColor,
  };
})()`;

const LISTEN_CODE = `(() => {
  const state = { storage: [], local: [] };
  globalThis.__probe120 = state;
  const medium = { origin: location.origin, href: location.href };
  try {
    localStorage.setItem('${PROBE_KEY}-t', '1');
    localStorage.removeItem('${PROBE_KEY}-t');
    medium.lsUsable = true;
  } catch (error) {
    medium.lsUsable = false;
    medium.lsError = String(error);
  }
  medium.chromeLocal = typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;
  medium.onChanged = typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.onChanged;
  window.addEventListener('storage', (event) => state.local.push({ key: event.key, newValue: event.newValue, sameArea: event.storageArea === localStorage }));
  if (medium.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => state.storage.push({
      area,
      keys: Object.keys(changes),
      newValue: changes[${quoteForJavaScriptSource(PROBE_KEY)}] ? changes[${quoteForJavaScriptSource(PROBE_KEY)}].newValue : null,
    }));
  }
  return medium;
})()`;

const WRITE_CODE = `(() => {
  const info = { origin: location.origin, href: location.href, lsUsable: false, setDone: false };
  info.chromeLocal = typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;
  info.onChanged = typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.onChanged;
  try {
    localStorage.setItem(${quoteForJavaScriptSource(PROBE_KEY)}, 'from-local');
    info.lsUsable = true;
  } catch (error) {
    info.lsError = String(error);
  }
  try {
    chrome.storage.local.set({ [${quoteForJavaScriptSource(PROBE_KEY)}]: 'from-chrome' }, () => { info.setDone = true; });
  } catch (error) {
    info.setError = String(error);
  }
  globalThis.__probe120Settings = info;
  return info;
})()`;

const READ_CODE = `(async () => {
  const state = globalThis.__probe120;
  let lsValue = null;
  try {
    lsValue = localStorage.getItem(${quoteForJavaScriptSource(PROBE_KEY)});
  } catch (error) {
    lsValue = 'error ' + String(error);
  }
  const stored = await new Promise((resolve) => {
    try {
      chrome.storage.local.get(${quoteForJavaScriptSource(PROBE_KEY)}, (items) => resolve(items));
    } catch (error) {
      resolve({ error: String(error) });
    }
  });
  return { storage: state.storage, local: state.local, lsValue, stored };
})()`;

function readPref(driver: Driver, key: string): Promise<unknown> {
  return driver.evaluate(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(key)}, (result) => resolve(result?.value)))`);
}

function writePref(driver: Driver, key: string, value: unknown): Promise<unknown> {
  return driver.evaluate(`vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(key)}, value: ${JSON.stringify(value)} })`);
}

async function setTheme(driver: Driver, theme: string): Promise<{ classSeen: boolean }> {
  await writePref(driver, CURRENT, theme);
  let classSeen = true;
  try {
    await driver.waitFor(`document.querySelector('#browser')?.classList.contains(${quoteForJavaScriptSource(`theme-id-${theme}`)})`, 6000);
  } catch {
    classSeen = false;
  }
  await driver.evaluate(`new Promise((resolve) => setTimeout(resolve, 700))`);
  return { classSeen };
}

const scenario: Scenario = {
  name: 'probe 120 skin variables',
  spec: '120',
  run: async (driver) => {
    const before = await Promise.all([readPref(driver, CURRENT), readPref(driver, USER), readPref(driver, SCHEDULE)]);
    const { themes } = JSON.parse(readFileSync(CATALOG, 'utf8')) as { themes: unknown[] };
    const result: Record<string, unknown> = {};
    try {
      await writePref(driver, USER, themes);
      await writePref(driver, SCHEDULE, 'off');
      const snapshots: Record<string, unknown> = {};
      for (const theme of THEMES) {
        const waited = await setTheme(driver, theme);
        const current = await readPref(driver, CURRENT);
        snapshots[theme] = { waited, current, ...(await driver.evaluate<Record<string, unknown>>(SNAPSHOT_CODE)) };
      }
      result['themes'] = snapshots;
      const windowMedium = await driver.evaluate(LISTEN_CODE);
      await pressSettingsShortcut(driver);
      const tab = await waitForSettingsTab(driver);
      await waitForSettingsContent(driver, tab);
      const settingsInfo = await readSettingsPage(driver, tab, WRITE_CODE);
      await driver.evaluate(`new Promise((resolve) => setTimeout(resolve, 1200))`);
      const settingsLater = await readSettingsPage(driver, tab, 'globalThis.__probe120Settings');
      const windowAfter = await driver.evaluate(READ_CODE);
      result['storage'] = { windowMedium, settingsInfo, settingsLater, windowAfter };
    } finally {
      try {
        await closeSettingsTabs(driver);
        await driver.evaluate(`(() => {
          try { localStorage.removeItem(${quoteForJavaScriptSource(PROBE_KEY)}); } catch {}
          try { chrome.storage.local.remove(${quoteForJavaScriptSource(PROBE_KEY)}); } catch {}
          return true;
        })()`);
      } catch (error) {
        result['cleanupError'] = String(error);
      }
      await writePref(driver, USER, before[1]);
      await writePref(driver, CURRENT, before[0]);
      await writePref(driver, SCHEDULE, before[2]);
    }
    throw new Error(`PROBE120 ${JSON.stringify(result)}`);
  },
};

export default scenario;
