import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ACTIVE_WORKSPACE, HEADER, selectWorkspace } from './narrowBar.js';
import { openTileMenu } from './tile.js';

const WORKSPACE = 'Lab Two';
const SETTLE_AFTER_CLOSE_MS = 500;
const MENU_ITEM = '[data-vivarcdi-menu] [role="menuitem"]';

const IDS_IN_WORKSPACE = `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => {
  const id = (result.value ?? result ?? []).find((entry) => entry.name === ${JSON.stringify(WORKSPACE)})?.id;
  chrome.tabs.query({ currentWindow: true }).then((tabs) => resolve(tabs
    .filter((tab) => String(JSON.parse(tab.vivExtData || '{}').workspaceId) === String(id))
    .sort((a, b) => Number(a.active) - Number(b.active))
    .map((tab) => tab.id)));
}))`;

const tileOf = (id: number): string => `[data-vivarcdi-tile-source="pinned"] > [data-vivarcdi-tile="${id}"]`;

function windowState(driver: Driver): Promise<string> {
  const stripTab = JSON.stringify(`${driver.selector('tabWrapper')}[data-id]`);
  return driver.evaluate<string>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => JSON.stringify({
    tabs: tabs.map((tab) => ({ id: tab.id, active: tab.active, pinned: tab.pinned, url: tab.url || tab.pendingUrl || '', vivExtData: tab.vivExtData })),
    spaceHeader: document.querySelector(${JSON.stringify(HEADER)})?.textContent ?? null,
    tiles: [...document.querySelectorAll('[data-vivarcdi-tile]')].map((tile) => ({
      id: tile.getAttribute('data-vivarcdi-tile'),
      source: tile.parentElement?.getAttribute('data-vivarcdi-tile-source') ?? null,
    })),
    stripTabs: [...document.querySelectorAll(${stripTab})].map((tab) => tab.getAttribute('data-id')),
  }))`);
}

async function closeByHand(driver: Driver, id: number): Promise<void> {
  await driver.evaluate(`chrome.tabs.update(${id}, { pinned: true })`);
  await driver.waitForElement(tileOf(id)).catch(async (error: unknown) => {
    throw new Error(`the last tab of ${WORKSPACE} got no tile before the close; state: ${await windowState(driver)}`, { cause: error });
  });
  await openTileMenu(driver, { row: tileOf(id) });
  await driver.click(MENU_ITEM, 'Close tab');
  await driver.waitFor(`chrome.tabs.query({}).then((tabs) => tabs.every((tab) => tab.id !== ${id}))`);
}

async function closeTheWorkspaceTabs(driver: Driver): Promise<number> {
  const ids = await driver.evaluate<number[]>(IDS_IN_WORKSPACE);
  const last = ids.pop();
  if (last === undefined) {
    throw new Error(`${WORKSPACE} has no tab to close`);
  }
  for (const id of ids) {
    await driver.evaluate(`chrome.tabs.remove(${id})`);
  }
  await closeByHand(driver, last);
  await driver.waitFor(`chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => tabs.length === 1)`);
  await driver.evaluate(`new Promise((resolve) => setTimeout(resolve, ${SETTLE_AFTER_CLOSE_MS}))`);
  return last;
}

const scenario: Scenario = {
  name: 'probe 673 closing the last tab of a workspace then pinning a tab',
  spec: '059',
  run: async (driver) => {
    let pinned: number | null = null;
    try {
      await selectWorkspace(driver, null);
      await selectWorkspace(driver, WORKSPACE);
      const closed = await closeTheWorkspaceTabs(driver);
      const afterClose = await windowState(driver);
      pinned = await driver.evaluate<number>(`chrome.tabs.create({ url: 'about:blank#673-probe', active: false }).then((tab) => tab.id)`);
      await driver.evaluate(`chrome.tabs.update(${pinned}, { pinned: true })`);
      const tile = await driver.waitForElement(tileOf(pinned)).then(() => true, () => false);
      const active = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
      const shown = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(HEADER)})?.textContent.includes(${JSON.stringify(WORKSPACE)}) ?? false`);
      const mismatch = shown && active === null;
      if (mismatch || !tile) {
        const state = await windowState(driver);
        throw new Error(`mismatch ${mismatch}, tile ${tile}, header names ${WORKSPACE} ${shown}, active tab workspace ${String(active)}, closed tab ${closed}; state after close: ${afterClose}; state: ${state}`);
      }
    } finally {
      if (pinned !== null) {
        await driver.evaluate(`chrome.tabs.remove(${pinned}).catch(() => undefined)`);
      }
      await selectWorkspace(driver, null).catch((error: unknown) => driver.note(`could not leave the workspace: ${String(error)}`));
    }
  },
};

export default scenario;
