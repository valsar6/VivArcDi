import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { FAVORITE_LINK, FOLDER_LINK, FOLDER_NAME, SPACE_NAME, bookmarkIdOf, importMadeUpFile, removeImported, spaceEntryUrl } from './arcImport.js';
import { WORKSPACE_NAMES, withSeededWorkspace } from './seededWorkspace.js';
import { closeSettingsTabs, openSettingsSection, pressSettingsShortcut, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';
import { diagState } from './diagState.js';

const LISTED_WAIT_MS = 40_000;
const SHOWN_WAIT_MS = 15_000;
const SHOWS_OWN_COLOR = `document.querySelector('#browser').getAttribute('data-vivarcdi-palette') === 'space'`;

async function expectShown(driver: Driver, url: string, attribute: string): Promise<void> {
  const id = await bookmarkIdOf(driver, url);
  if (id === null) {
    throw new Error(`the import made no bookmark for ${url}`);
  }
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(`[${attribute}="${id}"]`)}) !== null`, SHOWN_WAIT_MS);
}

async function expectFolder(driver: Driver): Promise<void> {
  const rows = `[...document.querySelectorAll('[data-vivarcdi-folder-id]')]`;
  await driver.waitFor(`${rows}.some((row) => row.textContent.includes(${quoteForJavaScriptSource(FOLDER_NAME)}))`, SHOWN_WAIT_MS);
  await driver.evaluate(`${rows}.find((row) => row.textContent.includes(${quoteForJavaScriptSource(FOLDER_NAME)})).click()`);
}

const scenario: Scenario = {
  name: 'an imported Arc space shows its folders and favorites',
  spec: '118',
  run: async (driver) => {
    const seed = { name: SPACE_NAME, url: '' };
    try {
      await withSeededWorkspace(driver, seed, async () => {
        await pressSettingsShortcut(driver);
        const tab = await waitForSettingsTab(driver);
        await waitForSettingsContent(driver, tab);
        await openSettingsSection(driver, 'import-from-arc');
        await importMadeUpFile(driver, tab);
        await driver.waitFor(`${WORKSPACE_NAMES}.then((names) => names.includes(${quoteForJavaScriptSource(SPACE_NAME)}))`, LISTED_WAIT_MS);
        seed.url = (await spaceEntryUrl(driver)) ?? '';
        await expectShown(driver, FAVORITE_LINK, 'data-vivarcdi-tile');
        await expectFolder(driver);
        await expectShown(driver, FOLDER_LINK, 'data-vivarcdi-link-id');
        await driver.waitFor(SHOWS_OWN_COLOR, SHOWN_WAIT_MS);
        driver.note(`diag 118 check end: ${await diagState(driver)}`);
      });
    } finally {
      driver.note(`diag 118 finally begin: ${await diagState(driver)}`);
      await removeImported(driver);
      await closeSettingsTabs(driver);
      driver.note(`diag 118 finally end: ${await diagState(driver)}`);
    }
  },
};

export default scenario;
