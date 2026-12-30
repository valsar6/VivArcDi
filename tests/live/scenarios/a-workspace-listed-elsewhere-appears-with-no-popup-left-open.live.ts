import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { WORKSPACE_NAMES, withSeededWorkspace } from './seededWorkspace.js';
import { Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

const WORKSPACE_BUTTON = 'WorkspaceButton';
const SYNC_FOLDER = 'VivArcDi Sync';
const SPACES = 'Spaces';
const SPACE_URL = 'https://vivarcdi.invalid/space/';
const SEED_NAME = 'Lab Three';
const SEED_SYNC_ID = 'live-088';
const SEED_DESCRIPTION = '{"icon":null,"iconId":null}';
const TAB_ADDRESS = 'about:blank';
const FOCUS_WAIT_MS = 10_000;
const LISTED_WAIT_MS = 25_000;
const CLOSE_WAIT_MS = 1_000;
const QUIET_WAIT_MS = 10_000;
const CLOSE_FAILED = 'the workspace popup did not close with Escape or the workspace button';
const CREATE_LEFT_POPUP = 'the workspace menu was left open after creating the workspace';

const FOCUSED = `(() => {
  const element = document.activeElement;
  return JSON.stringify({ hasFocus: document.hasFocus(), tag: element?.tagName, id: element?.id,
    className: String(element?.className), placeholder: element?.getAttribute('placeholder') });
})()`;

const QUIET = `document.hasFocus() && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)
  && !document.activeElement?.isContentEditable`;

async function waitForFocus(driver: Driver): Promise<void> {
  const focused = await driver.waitFor('document.hasFocus()', FOCUS_WAIT_MS).then(() => true, () => false);
  if (!focused) {
    throw new Error('the lab window has no focus: the workspace sync waits for a quiet moment');
  }
}

async function waitForQuiet(driver: Driver): Promise<void> {
  const quiet = await driver.waitFor(QUIET, QUIET_WAIT_MS).then(() => true, () => false);
  if (!quiet) {
    const focused = await driver.evaluate<string>(FOCUSED);
    throw new Error(`no quiet moment, the workspace sync waits: ${focused}`);
  }
}

async function leaveTextField(driver: Driver): Promise<void> {
  await driver.waitFor(`document.activeElement?.tagName === 'INPUT'`, CLOSE_WAIT_MS).catch(() => undefined);
  await driver.evaluate('document.activeElement?.blur()');
}

async function showWorkspaceButton(driver: Driver, toolbars: Toolbars, original: ToolbarLists): Promise<void> {
  const before = original.before.includes(WORKSPACE_BUTTON) ? original.before : [WORKSPACE_BUTTON, ...original.before];
  await toolbars.write({ before, after: original.after });
  await driver.waitForElement(driver.selector('workspaceMenuButton'));
}

async function seedSpace(driver: Driver, name: string, syncId: string): Promise<void> {
  await driver.evaluate(`(async () => {
    const [root] = await chrome.bookmarks.getTree();
    let parentId;
    for (const title of [${JSON.stringify(SYNC_FOLDER)}, ${JSON.stringify(SPACES)}]) {
      const children = parentId === undefined
        ? (root.children ?? []).flatMap((node) => node.children ?? [])
        : await chrome.bookmarks.getChildren(parentId);
      const found = children.find((node) => node.url === undefined && node.title === title);
      parentId = (found ?? (await chrome.bookmarks.create({ parentId, title }))).id;
    }
    const title = ${JSON.stringify(name)};
    const url = ${JSON.stringify(`${SPACE_URL}${syncId}`)};
    const link = await chrome.bookmarks.create({ parentId, title, url });
    await chrome.bookmarks.update(link.id, { description: ${JSON.stringify(SEED_DESCRIPTION)} });
  })()`);
}

async function waitForWorkspace(driver: Driver, name: string): Promise<void> {
  const listed = `${WORKSPACE_NAMES}.then((names) => names.includes(${quoteForJavaScriptSource(name)}))`;
  const appeared = await driver.waitFor(listed, LISTED_WAIT_MS).then(() => true, () => false);
  if (!appeared) {
    const names = await driver.evaluate<string[]>(WORKSPACE_NAMES);
    throw new Error(`the workspace ${name} never appeared: the list holds ${JSON.stringify(names)}`);
  }
}

async function expectPopupGone(driver: Driver, message: string): Promise<void> {
  const popup = driver.selector('workspacePopup');
  await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(popup)})`).catch(() => undefined);
  if (await driver.exists(popup)) {
    throw new Error(message);
  }
}

async function closePopup(driver: Driver): Promise<void> {
  const gone = `!document.querySelector(${quoteForJavaScriptSource(driver.selector('workspacePopup'))})`;
  await driver.press('Escape');
  const closed = await driver.waitFor(gone, CLOSE_WAIT_MS).then(() => true, () => false);
  if (!closed) {
    await driver.click(driver.selector('workspaceButton'));
    await driver.waitFor(gone, CLOSE_WAIT_MS).catch(() => undefined);
  }
}

function createTab(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(TAB_ADDRESS)}, active: true }).then((tab) => tab.id)`);
}

async function openAndCloseTab(driver: Driver): Promise<void> {
  const id = await createTab(driver);
  try {
    await driver.waitForElement(`${driver.selector('tabWrapper')}[data-id="tab-${id}"]`);
  } finally {
    await driver.evaluate(`chrome.tabs.remove(${id})`);
  }
}

async function driveWindow(driver: Driver): Promise<void> {
  await driver.click(driver.selector('workspaceMenuButton'));
  await driver.waitForElement(driver.selector('workspacePopup'));
  await closePopup(driver);
  await expectPopupGone(driver, CLOSE_FAILED);
  await openAndCloseTab(driver);
}

const scenario: Scenario = {
  name: 'a workspace listed elsewhere appears with no popup left open',
  spec: '088',
  run: async (first, lab) => {
    await waitForFocus(first);
    const toolbars = new Toolbars(first);
    await toolbars.ready();
    const original = await toolbars.read();
    const live = { current: first };
    let quietTab: number | null = null;
    try {
      await showWorkspaceButton(first, toolbars, original);
      quietTab = await createTab(first);
      await leaveTextField(first);
      await waitForQuiet(first);
      await withSeededWorkspace(live, lab, { name: SEED_NAME, url: `${SPACE_URL}${SEED_SYNC_ID}` }, async () => {
        await seedSpace(first, SEED_NAME, SEED_SYNC_ID);
        await waitForWorkspace(first, SEED_NAME);
        await expectPopupGone(first, CREATE_LEFT_POPUP);
        await driveWindow(first);
      });
    } finally {
      if (quietTab !== null) {
        await live.current.evaluate(`chrome.tabs.remove(${quietTab}).catch(() => undefined)`).catch((error: unknown) => first.note(`could not close the quiet tab: ${String(error)}`));
      }
      await new Toolbars(live.current).write(original).catch((error: unknown) => first.note(`could not put the toolbars back: ${String(error)}`));
    }
  },
};

export default scenario;
