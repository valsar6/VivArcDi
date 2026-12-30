import type { Driver } from '../../../scripts/live/Driver.js';
import type { LabControl } from '../../../scripts/live/LabRestart.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const OUTSIDE_WORKSPACES = 'button.this-window';

const GONE_WAIT_MS = 1_000;
const STORE_WAIT_MS = 10_000;
const REMOVE_ATTEMPTS = 3;
const SYNC_WAIT_MS = 8_000;
const STEADY_MS = 2_000;
const POLL_MS = 200;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const WORKSPACE_OF = `(tab) => { try { return JSON.parse(tab.vivExtData || '{}').workspaceId ?? null; } catch { return null; } }`;

export const NEW_TAB_WORKSPACE = `(async () => {
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  const read = await chrome.tabs.get(tab.id);
  await chrome.tabs.remove(tab.id);
  return (${WORKSPACE_OF})(read);
})()`;

/** What a seeded workspace is: its name in Vivaldi and the address of its bookmark in the sync store. */
export interface Seed {
  name: string;
  url: string;
}

/** The driver of the running Vivaldi: a cleanup that restarts Vivaldi swaps it for the new window's driver. */
export interface LiveDriver {
  current: Driver;
}

function unlistWorkspaceExpression(name: string): string {
  return `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => {
    const list = result.value ?? result ?? [];
    const seeded = list.filter((entry) => entry.name === ${quoteForJavaScriptSource(name)}).map((entry) => String(entry.id));
    if (seeded.length > 0) {
      vivaldi.prefs.set({ path: 'vivaldi.workspaces.list', value: list.filter((entry) => !seeded.includes(String(entry.id))) });
    }
    chrome.tabs.query({}).then((tabs) => {
      const ids = tabs.filter((tab) => seeded.includes(String((${WORKSPACE_OF})(tab)))).map((tab) => tab.id);
      return ids.length > 0 ? chrome.tabs.remove(ids) : undefined;
    }).then(() => resolve(seeded.length));
  }))`;
}

function bookmarkCountExpression(url: string): string {
  return `chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(url)} }).then((found) => found.length)`;
}

function removeBookmarksExpression(url: string): string {
  return `chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(url)} })
    .then((found) => Promise.all(found.map((node) => chrome.bookmarks.remove(node.id))))`;
}

export const WORKSPACE_NAMES = `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => {
  resolve((result.value ?? result ?? []).map((entry) => entry.name));
}))`;

async function leaveWorkspaces(driver: Driver): Promise<void> {
  const popup = driver.selector('workspacePopup');
  await driver.click(driver.selector('workspaceMenuButton'));
  await driver.waitForElement(`${popup} ${OUTSIDE_WORKSPACES}`);
  await driver.click(`${popup} ${OUTSIDE_WORKSPACES}`);
  const gone = `!document.querySelector(${quoteForJavaScriptSource(popup)})`;
  const closed = await driver.waitFor(gone, GONE_WAIT_MS).then(() => true, () => false);
  if (!closed) {
    await driver.press('Escape');
    await driver.waitFor(gone, GONE_WAIT_MS).catch(() => undefined);
  }
}

async function waitUntilUnlisted(driver: Driver, name: string): Promise<void> {
  const unlisted = `${WORKSPACE_NAMES}.then((names) => !names.includes(${quoteForJavaScriptSource(name)}))`;
  await driver.waitFor(unlisted, STORE_WAIT_MS).catch(() => undefined);
}

function bookmarkCount(driver: Driver, url: string): Promise<number> {
  return driver.evaluate<number>(bookmarkCountExpression(url));
}

async function waitForStore(driver: Driver, url: string): Promise<void> {
  const deadline = Date.now() + SYNC_WAIT_MS;
  while ((await bookmarkCount(driver, url)) > 0 && Date.now() < deadline) {
    await pause(POLL_MS);
  }
}

async function dropBookmark(driver: Driver, url: string): Promise<void> {
  await waitForStore(driver, url);
  for (let attempt = 0; attempt < REMOVE_ATTEMPTS; attempt++) {
    await driver.evaluate(removeBookmarksExpression(url));
    await pause(STEADY_MS);
    if ((await bookmarkCount(driver, url)) === 0) {
      return;
    }
  }
}

/**
 * Fails unless the window is back where it was before the seed: no workspace for a new tab, the
 * workspace list as it was and no bookmark left for the seed.
 *
 * @param driver The lab driver.
 * @param seed The seeded workspace.
 * @param names The names Vivaldi listed before the seed.
 * @throws {Error} With every difference found.
 */
export async function expectSeedGone(driver: Driver, seed: Seed, names: string[]): Promise<void> {
  const problems: string[] = [];
  const workspace = await driver.evaluate<string | null>(NEW_TAB_WORKSPACE);
  if (workspace !== null) {
    problems.push(`a new tab goes to workspace ${workspace}, not outside every workspace`);
  }
  const listed = await driver.evaluate<string[]>(WORKSPACE_NAMES);
  if (JSON.stringify(listed) !== JSON.stringify(names)) {
    problems.push(`Vivaldi lists ${JSON.stringify(listed)} instead of ${JSON.stringify(names)}`);
  }
  if ((await bookmarkCount(driver, seed.url)) > 0) {
    problems.push(`the sync store still holds ${seed.url}`);
  }
  if (problems.length > 0) {
    throw new Error(`the seeded workspace ${seed.name} was not removed: ${problems.join('; ')}`);
  }
}

async function removeSeed(live: LiveDriver, lab: LabControl, seed: Seed, names: string[]): Promise<void> {
  await leaveWorkspaces(live.current);
  await live.current.evaluate(unlistWorkspaceExpression(seed.name));
  await waitUntilUnlisted(live.current, seed.name);
  await dropBookmark(live.current, seed.url);
  live.current = await lab.restart();
  await expectSeedGone(live.current, seed, names);
}

/**
 * Runs a check that seeds a workspace, then puts the window back outside every workspace, removes the
 * workspace, its tabs and its bookmark, and verifies it. Creating a workspace through Vivaldi's menu
 * moves the window into it, and every tab opened later would land there. The preference list is not
 * enough to remove a workspace: Vivaldi keeps it in its own store and puts it back the next time it
 * writes the list, so the cleanup restarts Vivaldi on the same profile, which loads the store from the
 * filtered list, and swaps `live.current` for the driver of the new window. When the check fails, a
 * failed cleanup is only noted, so the report keeps the first error.
 *
 * @param live The driver of the running Vivaldi.
 * @param lab What the scenario may ask of the lab.
 * @param seed The workspace the check seeds.
 * @param check What to run with the seed.
 */
export async function withSeededWorkspace(live: LiveDriver, lab: LabControl, seed: Seed, check: () => Promise<void>): Promise<void> {
  const names = await live.current.evaluate<string[]>(WORKSPACE_NAMES);
  let passed = false;
  try {
    await check();
    passed = true;
  } finally {
    const removing = removeSeed(live, lab, seed, names);
    await (passed ? removing : removing.catch((error: unknown) => live.current.note(`could not remove the seeded workspace: ${String(error)}`)));
  }
}
