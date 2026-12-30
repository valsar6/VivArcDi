import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { selectWorkspace } from './narrowBar.js';
import { readPage, waitForPageColors, windowWears, withSettingsPage } from './settingsColors.js';
import type { Worn } from './settingsColors.js';
import { SETTINGS_PATH } from './settingsPage.js';
import { choosePreset, withSpaceColors } from './spaceTheme.js';
import { DARK_THEME, LIGHT_THEME, setTheme, WAIT_MS, withThemeCatalog } from './vivaldiSkin.js';

const WORKSPACE = 'Lab One';
const PRESET = 'Pink';
const POLL_MS = 100;

async function expectTheChosenThemeWithoutAReload(driver: Driver): Promise<void> {
  const light = await waitForPageColors(driver, () => windowWears(driver), LIGHT_THEME);
  await driver.evaluateInTab(SETTINGS_PATH, 'window.labMark = true');
  await driver.clickInTab(SETTINGS_PATH, `#themes button[data-vivarcdi-card="${DARK_THEME}"]`);
  await driver.waitFor(`document.querySelector('#browser')?.classList.contains('theme-id-${DARK_THEME}')`, WAIT_MS);
  const dark = await waitForPageColors(driver, () => windowWears(driver), DARK_THEME);
  if (light.colored !== 'light' || dark.colored !== 'dark') {
    throw new Error(`the page went from ${String(light.colored)} to ${String(dark.colored)}, not from light to dark`);
  }
  if (!(await driver.evaluateInTab<boolean>(SETTINGS_PATH, 'window.labMark === true'))) {
    throw new Error('the page was loaded again when the theme changed');
  }
}

async function waitForChange(driver: Driver, before: Worn): Promise<Worn> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const now = await windowWears(driver);
    if (JSON.stringify(now) !== JSON.stringify(before)) {
      return now;
    }
    if (Date.now() >= deadline) {
      throw new Error(`the second window kept ${JSON.stringify(before)} after the theme changed`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function expectItsOwnWindow(driver: Driver, second: Driver): Promise<void> {
  await waitForPageColors(driver, () => windowWears(driver), `${WORKSPACE} before the change`);
  const other = await windowWears(second);
  await setTheme(driver, LIGHT_THEME);
  const changed = await waitForChange(second, other);
  await waitForPageColors(driver, () => windowWears(driver), `${WORKSPACE} after the second window changed`);
  const { worn } = await readPage(driver);
  if ([other, changed].some((colors) => JSON.stringify(colors) === JSON.stringify(worn))) {
    throw new Error(`both windows show ${JSON.stringify(worn)}, so the page cannot tell which one it follows`);
  }
}

const scenario: Scenario = {
  name: 'the settings page follows a change of theme',
  spec: '124',
  run: (driver, lab) =>
    withThemeCatalog(driver, async () => {
      await setTheme(driver, LIGHT_THEME);
      await withSettingsPage(driver, () => expectTheChosenThemeWithoutAReload(driver));
      await withSpaceColors(driver, [WORKSPACE], async () => {
        await selectWorkspace(driver, WORKSPACE);
        await choosePreset(driver, PRESET);
        await withSettingsPage(driver, async () => {
          const window = await lab.secondWindow();
          try {
            await expectItsOwnWindow(driver, window.driver);
          } finally {
            await window.close().catch(() => undefined);
          }
        });
      });
    }),
};

export default scenario;
