import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { ACTIVE_WORKSPACE, selectWorkspace } from './narrowBar.js';
import { openTileMenu } from './tile.js';

export const EMPTIED = 'Lab Two';

const MENU_ITEM = '[data-vivarcdi-menu] [role="menuitem"]';
const SAMPLE_MS = 200;
const SAMPLES = 5;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const WORKSPACE_OF_TAB = `(tab) => { try { return JSON.parse(tab.vivExtData || '{}').workspaceId ?? null; } catch { return null; } }`;

const ACTIVE_OUTSIDE = `chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => tab !== undefined && (${WORKSPACE_OF_TAB})(tab) === null)`;

export interface OpenedTab {
  id: number;
  wrapper: string;
}

export interface Emptied {
  /** Opens a background tab of the emptied workspace, closed again after the check. */
  open: (url: string, pinned: boolean) => Promise<OpenedTab>;
  /** The id of the tab opened outside every workspace, or null when none was asked for. */
  outside: number | null;
}

export const pinnedTile = (id: number): string => `[data-vivarcdi-tile-source="pinned"] > [data-vivarcdi-tile="${id}"]`;

function workspaceId(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve(
    (result.value ?? result ?? []).find((entry) => entry.name === ${quoteForJavaScriptSource(EMPTIED)})?.id)))`);
}

async function leaveOneTab(driver: Driver, workspace: number): Promise<number> {
  const kept = await driver.evaluate<number | null>(`(async () => {
    const mine = (await chrome.tabs.query({ currentWindow: true })).filter((tab) => String((${WORKSPACE_OF_TAB})(tab)) === '${workspace}');
    const keep = mine.find((tab) => tab.active) ?? mine[0];
    if (keep === undefined) return null;
    await chrome.tabs.update(keep.id, { active: true });
    await chrome.tabs.remove(mine.filter((tab) => tab.id !== keep.id).map((tab) => tab.id));
    return keep.id;
  })()`);
  if (kept === null) {
    throw new Error(`${EMPTIED} has no tab to close`);
  }
  return kept;
}

async function closeFromTile(driver: Driver, id: number): Promise<void> {
  await driver.evaluate(`chrome.tabs.update(${id}, { pinned: true })`);
  await driver.waitForElement(pinnedTile(id));
  await openTileMenu(driver, { row: pinnedTile(id) });
  await driver.click(MENU_ITEM, 'Close tab');
}

async function empty(driver: Driver, workspace: number): Promise<void> {
  const last = await leaveOneTab(driver, workspace);
  await closeFromTile(driver, last);
  try {
    await driver.waitFor(`chrome.tabs.query({}).then((tabs) => tabs.every((tab) => tab.id !== ${last}))`);
    await driver.waitFor(ACTIVE_OUTSIDE);
    for (let sample = 0; sample < SAMPLES; sample++) {
      await pause(SAMPLE_MS);
      await driver.waitFor(ACTIVE_OUTSIDE, SAMPLE_MS);
    }
  } catch (error) {
    throw new Error(`the emptied state of ${EMPTIED} was not reached: its last tab closed and the active tab outside every workspace`, { cause: error });
  }
}

interface Target {
  workspace: number | null;
  opened: number[];
}

async function openIn(driver: Driver, { workspace, opened }: Target, url: string, pinned: boolean): Promise<OpenedTab> {
  const id = await driver.evaluate<number>(`chrome.tabs.create({ url: ${quoteForJavaScriptSource(url)}, active: false }).then((tab) => tab.id)`);
  opened.push(id);
  await driver.evaluate(`chrome.tabs.get(${id}).then((tab) => chrome.tabs.update(${id}, {
    vivExtData: JSON.stringify({ ...JSON.parse(tab.vivExtData || '{}'), workspaceId: ${workspace ?? 'undefined'} }),
    pinned: ${pinned},
  }))`);
  await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.url === ${quoteForJavaScriptSource(url)} && (${WORKSPACE_OF_TAB})(tab) === ${workspace})`);
  return { id, wrapper: `${driver.selector('tabWrapper')}[data-id="tab-${id}"]` };
}

async function openOutside(driver: Driver, opened: number[], url: string | undefined): Promise<number | null> {
  return url === undefined ? null : (await openIn(driver, { workspace: null, opened }, url, false)).id;
}

/**
 * Empties a workspace the way issue 677 did: it is left with one tab, which is closed with Close tab
 * on its tile, so that Vivaldi still shows the workspace while the active tab is outside it.
 * Afterwards it closes what the check opened and puts the workspace back.
 *
 * @param driver The lab driver.
 * @param check What to run in that state.
 * @param outsideUrl A page to open outside every workspace before the state is reached: a tab created
 * while Vivaldi shows a workspace lands in it.
 * @throws {Error} When the state is not reached, or with what the check throws.
 */
export async function withEmptiedWorkspace(driver: Driver, check: (emptied: Emptied) => Promise<void>, outsideUrl?: string): Promise<void> {
  const previous = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
  const opened: number[] = [];
  try {
    await selectWorkspace(driver, null);
    const outside = await openOutside(driver, opened, outsideUrl);
    await selectWorkspace(driver, EMPTIED);
    const workspace = await workspaceId(driver);
    await empty(driver, workspace);
    await check({
      open: (url, pinned) => openIn(driver, { workspace, opened }, url, pinned),
      outside,
    });
  } finally {
    for (const id of opened) {
      await driver.evaluate(`chrome.tabs.remove(${id}).catch(() => undefined)`);
    }
    await selectWorkspace(driver, previous).catch((error: unknown) => driver.note(`could not put the workspace back: ${String(error)}`));
  }
}
