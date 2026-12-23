import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { selectWorkspace } from './narrowBar.js';
import { openTileMenu } from './tile.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const ITEM = '[data-vivarcdi-menu] [role="menuitem"]';

const tileOf = (id: number): string => `[data-vivarcdi-tile-source="pinned"] > [data-vivarcdi-tile="${id}"]`;

function pinnedState(driver: Driver): Promise<string> {
  const stripTab = JSON.stringify(`${driver.selector('tabWrapper')}[data-id]`);
  return driver.evaluate<string>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => JSON.stringify({
    tabs: tabs.map((tab) => ({ id: tab.id, active: tab.active, pinned: tab.pinned, url: tab.url || tab.pendingUrl || '', vivExtData: tab.vivExtData })),
    spaceHeader: document.querySelector('[data-vivarcdi-space-header]')?.textContent ?? null,
    tiles: [...document.querySelectorAll('[data-vivarcdi-tile]')].map((tile) => ({
      id: tile.getAttribute('data-vivarcdi-tile'),
      source: tile.parentElement?.getAttribute('data-vivarcdi-tile-source') ?? null,
    })),
    stripTabs: [...document.querySelectorAll(${stripTab})].map((tab) => tab.getAttribute('data-id')),
  }))`);
}

async function waitForTile(driver: Driver, id: number): Promise<void> {
  try {
    await driver.waitForElement(tileOf(id));
  } catch (error) {
    const state = await pinnedState(driver).catch((failure: unknown) => `not read: ${String(failure)}`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; state: ${state}`, { cause: error });
  }
}

async function openPinnedTab(driver: Driver, name: string, ids: number[]): Promise<number> {
  const id = await driver.evaluate<number>(`chrome.tabs.create({ url: 'about:blank#059-${name}', active: false }).then((tab) => tab.id)`);
  ids.push(id);
  await driver.evaluate(`chrome.tabs.update(${id}, { pinned: true })`);
  await waitForTile(driver, id);
  return id;
}

async function chooseOnTile(driver: Driver, id: number, label: string): Promise<void> {
  await openTileMenu(driver, { row: tileOf(id) });
  await driver.click(ITEM, label);
}

async function waitForNoTile(driver: Driver, id: number): Promise<void> {
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(tileOf(id))}) === null`);
}

async function checkUnpinned(driver: Driver, id: number): Promise<void> {
  const wrapper = JSON.stringify(`${driver.selector('tabWrapper')}[data-id="tab-${id}"]`);
  await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.pinned === false)`);
  await driver.waitFor(`(() => {
    const box = document.querySelector(${wrapper})?.getBoundingClientRect();
    return box !== undefined && box.width > 0 && box.height > 0;
  })()`);
}

const scenario: Scenario = {
  name: 'the menu of a pinned tile unpins one tab and closes another',
  spec: '059',
  run: async (driver) => {
    const ids: number[] = [];
    try {
      await selectWorkspace(driver, null);
      const unpinned = await openPinnedTab(driver, 'unpin', ids);
      const closed = await openPinnedTab(driver, 'close', ids);
      await chooseOnTile(driver, unpinned, 'Unpin tab');
      await checkUnpinned(driver, unpinned);
      await waitForNoTile(driver, unpinned);
      await chooseOnTile(driver, closed, 'Close tab');
      await driver.waitFor(`chrome.tabs.query({}).then((tabs) => tabs.every((tab) => tab.id !== ${closed}))`);
      await waitForNoTile(driver, closed);
    } finally {
      for (const id of ids) {
        await driver.evaluate(`chrome.tabs.remove(${id}).catch(() => undefined)`);
      }
    }
  },
};

export default scenario;
