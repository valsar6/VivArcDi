import { mkdirSync, writeFileSync } from 'node:fs';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { closePanel, openPanel, openPanelByFocus } from './addressEdit.js';
import { typeForSuggestions, visitPages } from './openAddress.js';
import { atPosition } from './popupWindows.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';
import { DARK_THEME, LIGHT_THEME, nextFrames, setTheme, withThemeCatalog } from './vivaldiSkin.js';

const OUT = 'build/live/screenshots';
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const scenario: Scenario = {
  name: 'probe 082 marea',
  spec: '082',
  run: async (driver) => {
    mkdirSync(OUT, { recursive: true });
    const failures: string[] = [];
    const shot = async (label: string): Promise<void> => {
      await pause(400);
      writeFileSync(`${OUT}/${label}.png`, await driver.screenshot());
    };
    const states = async (label: string, open: () => Promise<unknown>): Promise<void> => {
      try {
        await shot(`${label}-rest`);
        await open();
        await shot(`${label}-open`);
        await typeForSuggestions(driver);
        await shot(`${label}-typed`);
      } catch (error) {
        failures.push(`${label}: ${String(error)}`);
      } finally {
        await closePanel(driver).catch((error: unknown) => failures.push(`${label} close: ${String(error)}`));
      }
    };
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await visitPages(driver);
        await openTranslatePage(driver, page.url);
        await driver.waitForElement(`${TAB_BAR_FIELD} .SiteInfoButton:is(.warning, .insecure)`);
        await withThemeCatalog(driver, async () => {
          for (const theme of [LIGHT_THEME, DARK_THEME]) {
            await setTheme(driver, theme);
            await pause(500);
            await nextFrames(driver);
            await states(`${theme}-left-warning`, () => openPanel(driver));
            await atPosition(driver, 'bottom', () => states(`${theme}-bottom`, () => openPanelByFocus(driver)));
            await atPosition(driver, 'right', () => states(`${theme}-right`, () => openPanel(driver)));
          }
        });
      });
    } finally {
      await page.close();
    }
    throw new Error(`PROBE082 done ${failures.join(' | ')}`);
  },
};

export default scenario;
