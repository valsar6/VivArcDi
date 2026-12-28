import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, readSettingsPage, SETTINGS_PATH, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';
import type { PageTab } from './settingsPage.js';
import { paletteIs, SKIN_KEY, storeSkin, storedSkinText, VIVALDI_SKIN, PALETTE_SKIN, WAIT_MS } from './vivaldiSkin.js';

const SWITCH = '#themes [role="switch"]';

function switchState(driver: Driver, tab: PageTab): Promise<string | null> {
  return readSettingsPage<string>(driver, tab, `String(document.querySelector(${JSON.stringify(SWITCH)})?.getAttribute('aria-checked'))`);
}

async function clickSwitch(driver: Driver): Promise<void> {
  await driver.clickInTab(SETTINGS_PATH, SWITCH);
}

const scenario: Scenario = {
  name: 'the skin chosen in settings reaches the sidebar',
  spec: '120',
  run: async (driver) => {
    const before = (await driver.storage<string>(SKIN_KEY)) ?? null;
    await storeSkin(driver, null);
    await driver.waitFor(`!(${paletteIs(driver, VIVALDI_SKIN)})`, WAIT_MS);
    try {
      await pressSettingsShortcut(driver);
      const tab = await waitForSettingsTab(driver);
      await waitForSettingsContent(driver, tab);
      const initial = await switchState(driver, tab);
      if (initial !== 'false') {
        throw new Error(`the skin switch is not off while no skin is stored: ${String(initial)}`);
      }
      await clickSwitch(driver);
      await driver.waitFor(paletteIs(driver, VIVALDI_SKIN), WAIT_MS);
      const stored = (await driver.storage<string>(SKIN_KEY)) ?? null;
      if (stored !== storedSkinText(VIVALDI_SKIN)) {
        throw new Error(`turning the switch on stored ${JSON.stringify(stored)} under ${SKIN_KEY}`);
      }
      const chosen = await switchState(driver, tab);
      if (chosen !== 'true') {
        throw new Error(`the skin switch is not on after the click: ${String(chosen)}`);
      }
      await clickSwitch(driver);
      await driver.waitFor(`!(${paletteIs(driver, VIVALDI_SKIN)})`, WAIT_MS);
      const storedOff = (await driver.storage<string>(SKIN_KEY)) ?? null;
      if (storedOff !== storedSkinText(PALETTE_SKIN)) {
        throw new Error(`turning the switch off stored ${JSON.stringify(storedOff)} under ${SKIN_KEY}`);
      }
    } finally {
      await storeSkin(driver, before);
      await closeSettingsTabs(driver);
    }
  },
};

export default scenario;
