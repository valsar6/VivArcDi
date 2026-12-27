import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { dropOnEdge, expectOnEdge, FOLDERS, readTabs, waitForDroppedSplit, withDragged } from './dragSplit.js';
import { waitUntil } from './savedTab.js';

function parentOf(driver: Driver, bookmarkId: string): Promise<string | null> {
  return driver.evaluate<string | null>(`chrome.bookmarks.get(${quoteForJavaScriptSource(bookmarkId)}).then(([node]) => node?.parentId ?? null, () => null)`);
}

const scenario: Scenario = {
  name: 'a link dropped on an edge opens in the split and stays in its folder',
  spec: '022',
  run: async (driver) => {
    await withDragged(driver, 'link', async (dragged) => {
      const { bookmarkId, row } = dragged.saved;
      const before = (await readTabs(driver)).filter((tab) => tab.bookmarkId === bookmarkId);
      if (before.length !== 0) {
        throw new Error(`the link had ${before.length} tabs before the drop: ${JSON.stringify(before)}`);
      }
      const parent = await parentOf(driver, bookmarkId);
      await dropOnEdge(driver, dragged, 'right');
      const pair = await waitForDroppedSplit(driver, dragged, 'right');
      await expectOnEdge(driver, 'right', pair);
      const opened = (await readTabs(driver)).filter((tab) => tab.bookmarkId === bookmarkId);
      if (opened.length !== 1 || opened[0]?.group !== pair.page.group) {
        throw new Error(`expected one tab of the link, in the split of the page on screen; the tabs of the link were ${JSON.stringify(opened)}`);
      }
      await waitUntil(driver, `document.querySelector(${quoteForJavaScriptSource(`${FOLDERS} ${row}`)}) !== null`).catch(async () => {
        throw new Error(`the row of the link is no longer in its folder after the drop; the link rows drawn are ${JSON.stringify(await driver.evaluate<string[]>(`[...document.querySelectorAll('[data-vivarcdi-link-id]')].map((element) => element.getAttribute('data-vivarcdi-link-id'))`))}`);
      });
      const after = await parentOf(driver, bookmarkId);
      if (after === null || after !== parent) {
        throw new Error(`the bookmark of the link moved from the folder ${parent} to ${after}`);
      }
    });
  },
};

export default scenario;
