import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { PageTab } from './settingsPage.js';

export const SPACE_NAME = 'Lab Arc';
export const FOLDER_NAME = 'Lab Arc folder';
export const FOLDER_LINK = 'https://lab-arc.invalid/in-the-folder';
export const FAVORITE_LINK = 'https://lab-arc.invalid/favorite';

const PAGE_WAIT_MS = 10_000;
const POLL_MS = 200;
const SPACE_URL = 'https://vivarcdi.invalid/space/';

const THEME = {
  background: { single: { _0: { style: { color: { _0: { blendedSingleColor: { _0: { color: { red: 1, green: 0, blue: 0.5, alpha: 1 }, modifiers: { intensityFactor: 0.8, noiseFactor: 0.2 } } } } } } } } },
};

const link = (id: string, savedURL: string): object => ({ id, title: id, data: { tab: { savedURL } } });

/** A made-up sidebar file with one pink space, one folder in it and one Favorite. */
export const MADE_UP_FILE = JSON.stringify({
  sidebar: {
    containers: [
      {
        items: [
          { id: 'favorites', childrenIds: ['favorite'], data: { itemContainer: {} } },
          link('favorite', FAVORITE_LINK),
          { id: 'pinned', childrenIds: ['folder'], data: { itemContainer: {} } },
          { id: 'open', childrenIds: [], data: { itemContainer: {} } },
          { id: 'folder', title: FOLDER_NAME, childrenIds: ['linked'], data: { list: {} } },
          link('linked', FOLDER_LINK),
        ],
        spaces: [{ id: 'space', title: SPACE_NAME, newContainerIDs: [{ pinned: {} }, 'pinned', { unpinned: {} }, 'open'], customInfo: { windowTheme: THEME } }],
        topAppsContainerIDs: [{ default: true }, 'favorites'],
      },
    ],
  },
});

const CHOOSE_FILE = `(() => {
  const input = document.querySelector('#import-from-arc input[type="file"]');
  if (!input) return false;
  const transfer = new DataTransfer();
  transfer.items.add(new File([${quoteForJavaScriptSource(MADE_UP_FILE)}], 'StorableSidebar.json', { type: 'application/json' }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
  return true;
})()`;

const PRESS_IMPORT = `(() => {
  const button = [...document.querySelectorAll('#import-from-arc button')].find((candidate) => candidate.textContent === 'Import');
  button?.click();
  return button !== undefined;
})()`;

async function untilTrueInPage(driver: Driver, tab: PageTab, code: string, what: string): Promise<void> {
  const webview = `${driver.selector('tabWebview')}[tab_id="${tab.id}"]`;
  const deadline = Date.now() + PAGE_WAIT_MS;
  while (Date.now() < deadline) {
    const done = await driver.evaluate<boolean>(`new Promise((resolve) => {
      document.querySelector(${quoteForJavaScriptSource(webview)}).executeScript({ code: ${quoteForJavaScriptSource(code)} }, (results) => resolve(Boolean(results && results[0])));
    })`);
    if (done) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error(`the settings page has no ${what}`);
}

/**
 * Gives the made-up file to the settings page and presses **Import**. The file reaches the page's file
 * input through a script, because no script can drive the system's file dialog.
 *
 * @param driver The lab driver.
 * @param tab The tab of the settings page, already drawn.
 */
export async function importMadeUpFile(driver: Driver, tab: PageTab): Promise<void> {
  await untilTrueInPage(driver, tab, CHOOSE_FILE, 'file input in Import from Arc');
  await untilTrueInPage(driver, tab, PRESS_IMPORT, 'Import button after the file was chosen');
}

/**
 * @param driver The lab driver.
 * @param url The address of an imported link.
 * @returns The id of its bookmark, or null while there is none.
 */
export function bookmarkIdOf(driver: Driver, url: string): Promise<string | null> {
  return driver.evaluate<string | null>(`chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(url)} }).then((found) => found[0]?.id ?? null)`);
}

/**
 * @param driver The lab driver.
 * @returns The address of the entry that asks the workspace sync for the space, or null while there is none.
 */
export function spaceEntryUrl(driver: Driver): Promise<string | null> {
  return driver.evaluate<string | null>(`chrome.bookmarks.search({ title: ${quoteForJavaScriptSource(SPACE_NAME)} })
    .then((found) => found.find((node) => node.url?.startsWith(${quoteForJavaScriptSource(SPACE_URL)}))?.url ?? null)`);
}

/**
 * Removes the imported Favorite and the folder of the space with everything in it.
 *
 * @param driver The lab driver.
 */
export async function removeImported(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const favorites = await chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(FAVORITE_LINK)} });
    const roots = (await chrome.bookmarks.search({ title: ${quoteForJavaScriptSource(SPACE_NAME)} })).filter((node) => node.url === undefined);
    await Promise.all([...favorites, ...roots].map((node) => chrome.bookmarks.removeTree(node.id)));
  })()`);
}
