import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { readSeaMark, seaMarkProblems } from './seaMarks.js';

const BASE = 'VivArcDi';
const OUTSIDE = 'Tabs';
const FOLDER_TITLE = 'Live check folder';
const LINK_TITLE = 'Live check folder link';
const LINK_URL = 'https://example.com/#121-folder-search';
const QUERY = 'nothing matches this query';
const PANEL = '[data-vivarcdi-preview]';
const EMPTY = `${PANEL} .vivarcdi-preview-empty`;
const WAIT_MS = 15_000;

async function createFolder(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(async () => {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    const workspaceId = JSON.parse(active.vivExtData || '{}').workspaceId;
    const list = await new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve(result.value ?? result)));
    const name = list.find((entry) => String(entry.id) === String(workspaceId))?.name ?? ${quoteForJavaScriptSource(OUTSIDE)};
    let parentId;
    for (const title of [${quoteForJavaScriptSource(BASE)}, name]) {
      const children = parentId === undefined ? (await chrome.bookmarks.getTree())[0].children.flatMap((node) => node.children ?? []) : await chrome.bookmarks.getChildren(parentId);
      const found = children.find((node) => node.url === undefined && node.title === title);
      parentId = (found ?? (await chrome.bookmarks.create({ parentId, title }))).id;
    }
    const folder = await chrome.bookmarks.create({ parentId, title: ${quoteForJavaScriptSource(FOLDER_TITLE)} });
    await chrome.bookmarks.create({ parentId: folder.id, title: ${quoteForJavaScriptSource(LINK_TITLE)}, url: ${quoteForJavaScriptSource(LINK_URL)} });
    return folder.id;
  })()`);
}

async function hoverFolder(driver: Driver, folderId: string): Promise<void> {
  const row = `[data-vivarcdi-folder-id="${folderId}"]`;
  await driver.waitForElement(row);
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(row)}).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))`);
  await driver.waitForElement(PANEL);
  await driver.waitFor(
    `(() => {
      const input = document.querySelector(${quoteForJavaScriptSource(`${PANEL} input[type="search"]`)});
      if (input === null) return false;
      input.value = ${quoteForJavaScriptSource(QUERY)};
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`,
    WAIT_MS,
  );
  await driver.waitForElement(EMPTY);
}

async function closePanel(driver: Driver): Promise<void> {
  if (await driver.exists(PANEL)) {
    await driver.press('Escape');
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(PANEL)}) === null`, WAIT_MS);
  }
}

const scenario: Scenario = {
  name: 'a folder search with no result shows a spyglass above its text',
  spec: '121',
  run: async (driver) => {
    const folderId = await createFolder(driver);
    try {
      await hoverFolder(driver, folderId);
      const problems = seaMarkProblems('spyglass', await readSeaMark(driver, EMPTY));
      if (problems.length > 0) {
        throw new Error(`the folder panel with no result: ${problems.join('; ')}`);
      }
    } finally {
      await closePanel(driver).catch(() => undefined);
      await driver.evaluate(`chrome.bookmarks.removeTree(${quoteForJavaScriptSource(folderId)}).catch(() => undefined)`);
    }
  },
};

export default scenario;
