import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { ActiveWorkspace } from '../../../src/core/workspaces/ActiveWorkspace.js';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import type { Logger } from '../../../src/core/support/Logger.js';
import { SpaceHeader } from '../../../src/modules/spaceheader/SpaceHeader.js';
import { TabData } from '../../../src/core/tabs/TabData.js';
import { HiddenTabs } from '../../../src/shared/tabs/HiddenTabs.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { BookmarkFolders } from '../../../src/modules/folders/BookmarkFolders.js';
import { BOOKMARK_FOLDERS_OPTIONS } from '../../../src/modules/folders/BookmarkFoldersOptions.js';
import type { BookmarkFoldersOptions } from '../../../src/modules/folders/BookmarkFoldersOptions.js';
import { DomDocument, asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { FolderCommands } from '../../../src/shared/links/FolderCommands.js';
import type { TreeEntry } from '../../../src/shared/links/FolderEntries.js';
import { VirtualFolders } from '../../../src/shared/links/VirtualFolders.js';
import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import { BookmarkWriter } from '../../../src/core/browser/bookmarks/BookmarkWriter.js';
import { LabelKeys, LinkLabels } from '../../../src/core/browser/LinkLabels.js';
import { BrowserBookmarks } from '../../../src/core/browser/bookmarks/BrowserBookmarks.js';
import { MemoryStorage, settle, silentLogger } from '../reopen/fakes.js';
import { CASETTA, FakePrefsApi, WORK } from '../../core/prefs.js';
import { FolderTabs, WritableChrome, bookmarkTree, folder, link, recordingChrome } from './fakes.js';
import { silentNotices } from '../../loader/fakes.js';

const MAHJONG = 'https://mahjongsoul.game.yo-star.com/';
const TREE = bookmarkTree([folder('10', 'Hobbies', [link('11', 'Mahjong Soul', MAHJONG)]), folder('20', 'Music')]);

const DEFAULT_OPTIONS: BookmarkFoldersOptions = { ...BOOKMARK_FOLDERS_OPTIONS.defaults, root: 'Importati da Firefox/Bookmarks Bar' };

interface SetupExtras {
  options?: BookmarkFoldersOptions;
  prefs?: BrowserPrefs;
  logger?: Logger;
  bookmarkWriter?: BookmarkWriter;
}

function setup(
  tabs: FolderTabs,
  bookmarks: BrowserBookmarks = recordingChrome(TREE).bookmarks,
  { options = DEFAULT_OPTIONS, prefs = new BrowserPrefs(undefined), logger = silentLogger(), bookmarkWriter = new BookmarkWriter(undefined) }: SetupExtras = {},
): { dom: DomDocument; module: BookmarkFolders; context: ModuleContext<BookmarkFoldersOptions> } {
  const dom = new DomDocument();
  const context = {
    document: asDocument(dom),
    selectors: new SelectorCatalog({ tabListHost: '.list', browser: '#browser', tabStrip: '.strip', tabWrapper: '.wrapper', tabBar: '.bar' }, 'test'),
    logger,
    options,
    tabs,
    bookmarks,
    bookmarkWriter,
    prefs,
    storage: new MemoryStorage(),
    notices: silentNotices(),
    activeWorkspace: new ActiveWorkspace(tabs, silentLogger()),
    shape: { add: () => undefined, report: () => undefined },
  } as unknown as ModuleContext<BookmarkFoldersOptions>;
  return { dom, module: new BookmarkFolders(), context };
}

const frame = async (): Promise<void> => {
  await settle();
  await new Promise((resolve) => setTimeout(resolve, 5));
};

const untilTitles = async (dom: DomDocument, expected: string[]): Promise<void> => {
  for (let attempt = 0; attempt < 40 && titles(dom).join('|') !== expected.join('|'); attempt += 1) {
    await frame();
  }
};

const toggleDelay = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 280));

const rows = (dom: DomDocument): DomNode[] => dom.parent.children[0]?.children[0]?.children ?? [];

function installFrames(t: TestContext): void {
  const frames = globalThis as unknown as Record<string, unknown>;
  frames['requestAnimationFrame'] = (run: () => void): NodeJS.Timeout => setTimeout(run, 0);
  frames['cancelAnimationFrame'] = (handle: NodeJS.Timeout): void => clearTimeout(handle);
  frames['MutationObserver'] = class {
    public observe(): void {}
    public disconnect(): void {}
  };
  t.after(() => {
    delete frames['requestAnimationFrame'];
    delete frames['cancelAnimationFrame'];
    delete frames['MutationObserver'];
  });
}

test('draws the folders above the tab list and removes them on stop', async (t) => {
  installFrames(t);
  const tabs = new FolderTabs([{ id: 1, active: true, url: 'https://example.com/' }]);
  const { dom, module, context } = setup(tabs);
  await module.start(context);
  await frame();
  assert.deepEqual(
    rows(dom).map((row) => row.textContent === '' ? row.children[1]?.textContent : row.textContent),
    ['Hobbies', 'Music'],
  );

  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  assert.equal(rows(dom).length, 3);

  rows(dom)[1]?.click();
  await settle();
  assert.deepEqual(tabs.actions()[0]?.[0], 'create');

  context.activeWorkspace.stop();
  module.stop();
  assert.deepEqual(dom.parent.children, [dom.list]);
  assert.equal(tabs.listenerCount(), 0);
});

test('hides the tab of a link from the tab list', async (t) => {
  installFrames(t);
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'https://example.com/' },
    { id: 2, url: 'https://id.atlassian.com/login', vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '11' } }) },
  ]);
  const { dom, module, context } = setup(tabs);
  const hidden = HiddenTabs.of(context.document);
  await module.start(context);
  await frame();
  assert.deepEqual([1, 2].map((id) => hidden.has(id)), [false, true]);

  module.stop();
  assert.deepEqual([1, 2].map((id) => hidden.has(id)), [false, false]);
  assert.deepEqual(dom.parent.children, [dom.list]);
});

test('links the open tab of a link at start and unlinks the tab of a removed bookmark', async (t) => {
  installFrames(t);
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'https://example.com/' },
    { id: 2, url: MAHJONG },
    { id: 3, url: 'https://old.example/', vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '99' } }) },
  ]);
  const { module, context } = setup(tabs);
  const hidden = HiddenTabs.of(context.document);
  await module.start(context);
  await frame();
  assert.deepEqual(JSON.parse(tabs.tabs.get(2)?.vivExtData ?? '{}'), { vivarcdi: { bookmarkId: '11' } });
  assert.equal(tabs.tabs.get(3)?.vivExtData, '{}');
  assert.deepEqual([2, 3].map((id) => hidden.has(id)), [true, false]);
  module.stop();
});

test('bookmark folders stay off without chrome.bookmarks', async () => {
  const tabs = new FolderTabs();
  const { dom, module, context } = setup(tabs, new BrowserBookmarks(undefined));
  await module.start(context);
  assert.deepEqual(dom.parent.children, [dom.list]);
  assert.equal(tabs.listenerCount(), 0);
});

test('bookmark folders stay off when the tab list is missing', async () => {
  const tabs = new FolderTabs();
  const { dom, module, context } = setup(tabs);
  dom.list.remove();
  await module.start(context);
  assert.equal(tabs.listenerCount(), 0);
});

const WORKSPACE_TREE = bookmarkTree([
  folder('10', 'Work', [folder('11', 'Jira', [link('12', 'Board', 'https://jira.example/')])]),
  folder('20', 'Music', [folder('21', 'Radio'), link('22', 'Player', 'https://player.example/')]),
]);
const BAR = 'Importati da Firefox/Bookmarks Bar';
const WORKSPACE_OPTIONS: BookmarkFoldersOptions = { ...BOOKMARK_FOLDERS_OPTIONS.defaults, workspaces: { Casetta: `${BAR}/Work`, Work: `${BAR}/Music` } };

const inWorkspace = (workspaceId: number): string => JSON.stringify({ workspaceId });

function workspaceSetup(options: BookmarkFoldersOptions = WORKSPACE_OPTIONS, chrome?: WritableChrome): { tabs: FolderTabs; prefs: FakePrefsApi; dom: DomDocument; module: BookmarkFolders; context: ModuleContext<BookmarkFoldersOptions> } {
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'https://example.com/', vivExtData: inWorkspace(CASETTA.id) },
    { id: 2, url: 'https://example.org/', vivExtData: inWorkspace(WORK.id) },
    { id: 3, url: 'https://example.net/' },
  ]);
  const prefs = new FakePrefsApi();
  prefs.values.set('vivaldi.workspaces.list', [CASETTA, WORK]);
  return { tabs, prefs, ...setup(tabs, chrome?.reader ?? recordingChrome(WORKSPACE_TREE).bookmarks, { options, prefs: new BrowserPrefs(prefs), ...(chrome === undefined ? {} : { bookmarkWriter: chrome.writer }) }) };
}

function activate(tabs: FolderTabs, tabId: number): void {
  tabs.tabs.forEach((tab, id) => tabs.tabs.set(id, { ...tab, active: id === tabId }));
  tabs.activated.forEach((listener) => listener({ tabId, windowId: 1 }));
}

const titles = (dom: DomDocument): Array<string | undefined> => rows(dom).map((row) => (row.textContent === '' ? row.children[1]?.textContent : row.textContent));
const sectionOf = (dom: DomDocument): DomNode | undefined => dom.parent.children[0]?.children[0];

const anchored = (dom: DomDocument): DomNode[] => dom.parent.children[0]?.children ?? [];
const headerOf = (dom: DomDocument): DomNode | undefined => anchored(dom).find((node) => node.hasAttribute('data-vivarcdi-space-header'));
const headerName = (dom: DomDocument): string | undefined => headerOf(dom)?.children.filter((part) => !part.hasAttribute('data-vivarcdi-space-add')).at(-1)?.textContent;
const folderSection = (dom: DomDocument): DomNode | undefined => anchored(dom).find((node) => node.hasAttribute('data-vivarcdi-folders'));
const folderTitles = (dom: DomDocument): Array<string | undefined> => (folderSection(dom)?.children ?? []).map((row) => (row.textContent === '' ? row.children[1]?.textContent : row.textContent));

test('renders the header and folder rows from one workspace', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup();
  const header = new SpaceHeader();
  await module.start(context);
  await header.start(context);
  await frame();
  assert.equal(headerName(dom), 'Casetta');
  assert.deepEqual(folderTitles(dom), ['Jira']);

  tabs.tabs.set(4, { id: 4, windowId: 1, url: 'vivaldi://inspect/#apps', vivExtData: inWorkspace(WORK.id) });
  activate(tabs, 4);
  await frame();
  assert.equal(headerName(dom), 'Casetta');
  assert.deepEqual(folderTitles(dom), ['Jira']);

  header.stop();
  module.stop();
  context.activeWorkspace.stop();
});

test('shows the folders of the active workspace', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup();
  await module.start(context);
  await frame();
  assert.deepEqual(titles(dom), ['Jira']);

  activate(tabs, 2);
  await frame();
  assert.deepEqual(titles(dom), ['Radio', 'Player']);

  activate(tabs, 1);
  await frame();
  assert.deepEqual(titles(dom), ['Jira']);
  module.stop();
});

test('follows a renamed workspace', async (t) => {
  installFrames(t);
  const { tabs, prefs, dom, module, context } = workspaceSetup();
  await module.start(context);
  activate(tabs, 2);
  await frame();
  assert.deepEqual(titles(dom), ['Radio', 'Player']);

  prefs.set({ path: 'vivaldi.workspaces.list', value: [CASETTA, { ...WORK, name: 'Elsewhere' }] });
  await frame();
  assert.deepEqual(titles(dom), [], 'a workspace with no entry uses the empty root');
  module.stop();
});

test('falls back to the default root outside any workspace', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup({ ...WORKSPACE_OPTIONS, root: `${BAR}/Music` });
  await module.start(context);
  activate(tabs, 3);
  await frame();
  assert.deepEqual(titles(dom), ['Radio', 'Player']);
  module.stop();
});

test('hides the section when the root is empty', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup({ ...WORKSPACE_OPTIONS, workspaces: { Casetta: `${BAR}/Work`, Work: '' } });
  await module.start(context);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('data-vivarcdi-empty'), false);

  activate(tabs, 2);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('data-vivarcdi-empty'), true);
  assert.deepEqual(titles(dom), []);

  activate(tabs, 1);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('data-vivarcdi-empty'), false);
  module.stop();
});

test('keeps the folders open in each workspace apart', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup({ ...WORKSPACE_OPTIONS, workspaces: { Casetta: `${BAR}/Work`, Work: `${BAR}/Work` } });
  await module.start(context);
  await frame();
  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  assert.equal(rows(dom).length, 2);

  activate(tabs, 2);
  await frame();
  assert.equal(rows(dom).length, 1);

  activate(tabs, 1);
  await frame();
  assert.equal(rows(dom).length, 2);
  module.stop();
});

test('keeps the tab of a link linked while another workspace shows its own folders', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup();
  tabs.tabs.set(4, { id: 4, windowId: 1, url: 'https://jira.example/', vivExtData: JSON.stringify({ workspaceId: CASETTA.id, vivarcdi: { bookmarkId: '12' } }) });
  await module.start(context);
  activate(tabs, 2);
  await frame();
  await frame();
  assert.deepEqual(titles(dom), ['Radio', 'Player']);
  assert.equal(TabData.ownOf(tabs.tabs.get(4) as chrome.tabs.Tab).bookmarkId, '12');
  module.stop();
});

test('creates nothing until the first write', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { tabs, dom, module, context } = workspaceSetup({ ...BOOKMARK_FOLDERS_OPTIONS.defaults }, chrome);
  await module.start(context);
  await frame();
  activate(tabs, 2);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('hidden'), true);
  assert.deepEqual(titles(dom), []);
  assert.deepEqual(chrome.calls.filter((call) => !call.startsWith('get')), []);
  module.stop();
});

test('shows the folder named after the workspace once it exists', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(bookmarkTree([folder('30', 'VivArcDi', [folder('31', 'Casetta', [folder('32', 'Hobbies'), link('33', 'Chess', 'https://chess.com/')])])]));
  const { dom, module, context } = workspaceSetup({ ...BOOKMARK_FOLDERS_OPTIONS.defaults }, chrome);
  await module.start(context);
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies', 'Chess']);
  module.stop();
});

test('listens to Cmd/Ctrl+D while it runs and stops on stop', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup({ ...BOOKMARK_FOLDERS_OPTIONS.defaults }, chrome);
  await module.start(context);
  assert.equal(dom.listeners.get('keydown')?.length, 2);
  module.stop();
  assert.deepEqual(dom.listeners.get('keydown'), []);
});

const EDITABLE: BookmarkFoldersOptions = { ...BOOKMARK_FOLDERS_OPTIONS.defaults, workspaces: { Casetta: `${BAR}/Work` } };
const fieldOf = (dom: DomDocument): DomNode | undefined => rows(dom)[0]?.children.find((child) => child.hasAttribute('data-vivarcdi-edit'));
const keyOn = (node: DomNode | undefined, key: string): void => node?.bubble({ type: 'keydown', key, stopPropagation: (): void => undefined, preventDefault: (): void => undefined } as unknown as Event);
const doubleClickFirst = (dom: DomDocument): void => rows(dom)[0]?.bubble({ type: 'dblclick', target: rows(dom)[0] } as unknown as Event);

const namedNode = (nodes: BookmarkNode[], title: string): BookmarkNode | undefined => nodes.flatMap((node) => (node.title === title ? [node] : namedNode(node.children ?? [], title) ?? [])).at(0);

test('saves the typed name of a folder', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Boards';
  keyOn(field, 'Enter');
  await frame();
  assert.deepEqual(chrome.calls.filter((call) => call.startsWith('update')), ['update 11']);
  assert.deepEqual(titles(dom), ['Boards']);
  module.stop();
});

test('renames the bookmark folder that the Bookmarks panel shows after a double click and a typed name', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Boards';
  keyOn(field, 'Enter');
  await frame();
  assert.equal(namedNode(chrome.tree, 'Boards')?.id, '11');
  assert.equal(namedNode(chrome.tree, 'Jira'), undefined);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'Boards')), ['Board']);
  module.stop();
});

test('clears the labels of removed folders when it starts', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { module, context } = workspaceSetup(EDITABLE, chrome);
  const labels = LinkLabels.of(context.storage, silentLogger());
  await labels.set(LabelKeys.bookmark('11'), { name: 'Jira' });
  await labels.set(LabelKeys.bookmark('9999'), { name: 'Gone' });
  await module.start(context);
  await frame();
  assert.deepEqual([...labels.all().keys()], ['bookmark:11']);
  module.stop();
});

test('keeps the name on escape or empty text', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const escaped = fieldOf(dom);
  assert.ok(escaped);
  escaped.value = 'Never';
  keyOn(escaped, 'Escape');
  doubleClickFirst(dom);
  const empty = fieldOf(dom);
  assert.ok(empty);
  empty.value = '  ';
  keyOn(empty, 'Enter');
  await frame();
  assert.deepEqual(chrome.calls.filter((call) => call.startsWith('update')), []);
  assert.deepEqual(titles(dom), ['Jira']);
  module.stop();
});

test('puts the folder back to its name when the rename fails', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  chrome.failing.add('update');
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Boards';
  keyOn(field, 'Enter');
  await frame();
  assert.deepEqual(titles(dom), ['Jira']);
  module.stop();
});

test('edits the new folder right after the plus button asks for it', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  FolderCommands.of(context.document).requestNewFolder();
  await frame();
  await frame();
  assert.deepEqual(chrome.created, ['Untitled']);
  assert.deepEqual(titles(dom).length, 2);
  const field = rows(dom)[1]?.children.find((child) => child.hasAttribute('data-vivarcdi-edit'));
  assert.equal(field?.value, 'Untitled');
  assert.equal(field?.selected, true);
  module.stop();
});

const childTitles = (node: BookmarkNode | undefined): string[] => node?.children?.map((child) => child.title) ?? [];

async function createFolderNamed(dom: DomDocument, context: ModuleContext<BookmarkFoldersOptions>, name: string): Promise<void> {
  FolderCommands.of(context.document).requestNewFolder();
  await frame();
  await frame();
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = name;
  keyOn(field, 'Enter');
  await frame();
  await frame();
}

test('shows the new folder only in the workspace where it was created', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(bookmarkTree([]));
  const { tabs, dom, module, context } = workspaceSetup({ ...BOOKMARK_FOLDERS_OPTIONS.defaults }, chrome);
  await module.start(context);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('hidden'), true);
  await createFolderNamed(dom, context, 'Projects');
  assert.deepEqual(titles(dom), ['Projects']);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'VivArcDi')), ['Casetta']);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'Casetta')), ['Projects']);
  activate(tabs, 2);
  await frame();
  await frame();
  assert.deepEqual(titles(dom), []);
  assert.equal(sectionOf(dom)?.hasAttribute('hidden'), true);
  activate(tabs, 1);
  await frame();
  await frame();
  assert.deepEqual(titles(dom), ['Projects']);
  module.stop();
});

test('renames the bookmark folder that the Bookmarks panel shows after a double click and a typed name', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Boards';
  keyOn(field, 'Enter');
  await frame();
  assert.equal(namedNode(chrome.tree, 'Boards')?.id, '11');
  assert.equal(namedNode(chrome.tree, 'Jira'), undefined);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'Boards')), ['Board']);
  module.stop();
});

test('clears the labels of removed folders when it starts', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { module, context } = workspaceSetup(EDITABLE, chrome);
  const labels = LinkLabels.of(context.storage, silentLogger());
  await labels.set(LabelKeys.bookmark('11'), { name: 'Jira' });
  await labels.set(LabelKeys.bookmark('9999'), { name: 'Gone' });
  await module.start(context);
  await frame();
  assert.deepEqual([...labels.all().keys()], ['bookmark:11']);
  module.stop();
});

test('keeps the name on escape or empty text', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const escaped = fieldOf(dom);
  assert.ok(escaped);
  escaped.value = 'Never';
  keyOn(escaped, 'Escape');
  doubleClickFirst(dom);
  const empty = fieldOf(dom);
  assert.ok(empty);
  empty.value = '  ';
  keyOn(empty, 'Enter');
  await frame();
  assert.deepEqual(chrome.calls.filter((call) => call.startsWith('update')), []);
  assert.deepEqual(titles(dom), ['Jira']);
  module.stop();
});

test('puts the folder back to its name when the rename fails', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  chrome.failing.add('update');
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  doubleClickFirst(dom);
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Boards';
  keyOn(field, 'Enter');
  await frame();
  assert.deepEqual(titles(dom), ['Jira']);
  module.stop();
});

test('edits the new folder right after the plus button asks for it', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  await module.start(context);
  await frame();
  FolderCommands.of(context.document).requestNewFolder();
  await frame();
  await frame();
  assert.deepEqual(chrome.created, ['Untitled']);
  assert.deepEqual(titles(dom).length, 2);
  const field = rows(dom)[1]?.children.find((child) => child.hasAttribute('data-vivarcdi-edit'));
  assert.equal(field?.value, 'Untitled');
  assert.equal(field?.selected, true);
  module.stop();
});

test('shows the new folder only in the workspace where it was created', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(bookmarkTree([]));
  const { tabs, dom, module, context } = workspaceSetup({ ...BOOKMARK_FOLDERS_OPTIONS.defaults }, chrome);
  await module.start(context);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('hidden'), true);
  FolderCommands.of(context.document).requestNewFolder();
  await frame();
  await frame();
  const field = fieldOf(dom);
  assert.ok(field);
  field.value = 'Projects';
  keyOn(field, 'Enter');
  await frame();
  await frame();
  assert.deepEqual(titles(dom), ['Projects']);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'VivArcDi')), ['Casetta']);
  assert.deepEqual(childTitles(namedNode(chrome.tree, 'Casetta')), ['Projects']);
  activate(tabs, 2);
  await frame();
  await frame();
  assert.deepEqual(titles(dom), []);
  assert.equal(sectionOf(dom)?.hasAttribute('hidden'), true);
  activate(tabs, 1);
  await frame();
  await frame();
  assert.deepEqual(titles(dom), ['Projects']);
  module.stop();
});

const TODAY_TAB_ID = 7;

function todayTabTarget(): unknown {
  const wrapper = { dataset: { id: `tab-${TODAY_TAB_ID}` }, closest: (): unknown => wrapper, querySelector: (): null => null };
  return { closest: (): unknown => wrapper, querySelector: (): unknown => wrapper };
}

function dragFromList(dom: DomDocument, from: { x: number; y: number }, to: { x: number; y: number }): void {
  dom.emit('mousedown', { button: 0, buttons: 1, clientX: from.x, clientY: from.y, target: todayTabTarget() });
  dom.emit('mousemove', { buttons: 1, clientX: to.x, clientY: to.y });
  dom.emit('mouseup', { buttons: 0, clientX: to.x, clientY: to.y });
}

function layOut(dom: DomDocument): void {
  const section = sectionOf(dom);
  assert.ok(section);
  section.rect = { left: 0, right: 200, top: 0, bottom: section.children.length * 30 };
  section.children.forEach((row, index) => (row.rect = { left: 0, right: 200, top: index * 30, bottom: index * 30 + 30 }));
}

const WORK_LINKS = bookmarkTree([folder('10', 'Work', [link('21', 'First', 'https://first.example/'), link('22', 'Second', 'https://second.example/')])]);

test('adds a dropped tab at the position of the drop', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORK_LINKS);
  const { tabs, dom, module, context } = workspaceSetup(EDITABLE, chrome);
  tabs.open({ id: TODAY_TAB_ID, url: 'https://dropped.example/', title: 'Dropped' });
  await module.start(context);
  await frame();
  layOut(dom);
  dragFromList(dom, { x: 500, y: 300 }, { x: 50, y: 35 });
  await untilTitles(dom, ['First', 'Dropped', 'Second']);
  assert.deepEqual(chrome.created, ['Dropped']);
  assert.deepEqual(titles(dom), ['First', 'Dropped', 'Second']);
  assert.equal(TabData.ownOf(await tabs.get(TODAY_TAB_ID)).bookmarkId, '500');
  module.stop();
});

test('hides a tab dropped on a folder from today and shows it below the folder', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { tabs, dom, module, context } = workspaceSetup(EDITABLE, chrome);
  tabs.open({ id: TODAY_TAB_ID, url: 'https://dropped.example/', title: 'Dropped' });
  await module.start(context);
  await frame();
  layOut(dom);
  const hidden = HiddenTabs.of(context.document);
  assert.equal(hidden.has(TODAY_TAB_ID), false);
  dragFromList(dom, { x: 500, y: 300 }, { x: 50, y: 15 });
  await untilTitles(dom, ['Jira', 'Board', 'Dropped']);
  const linked = await tabs.get(TODAY_TAB_ID);
  tabs.updated.forEach((listener) => listener(TODAY_TAB_ID, { status: 'complete' }, linked));
  await frame();
  await frame();
  assert.deepEqual(titles(dom), ['Jira', 'Board', 'Dropped']);
  assert.equal(hidden.has(TODAY_TAB_ID), true);
  assert.equal(TabData.ownOf(await tabs.get(TODAY_TAB_ID)).bookmarkId, '500');
  module.stop();
});

test('adds a dropped tab at the end when it is released under the last row', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORK_LINKS);
  const { tabs, dom, module, context } = workspaceSetup(EDITABLE, chrome);
  tabs.open({ id: TODAY_TAB_ID, url: 'https://dropped.example/', title: 'Dropped' });
  await module.start(context);
  await frame();
  layOut(dom);
  dragFromList(dom, { x: 500, y: 300 }, { x: 50, y: 55 });
  await untilTitles(dom, ['First', 'Second', 'Dropped']);
  assert.deepEqual(titles(dom), ['First', 'Second', 'Dropped']);
  module.stop();
});

const LIVE_PATH = 'github.com/acme/web/pull/7';
const liveFolder = (warning?: string): TreeEntry => ({
  kind: 'folder',
  id: 'live:f1',
  title: 'Pull Requests',
  depth: 0,
  live: true,
  ...(warning === undefined ? {} : { warning }),
  children: [{ kind: 'link', id: 'live:f1:7', title: 'Fix the tab bar', url: `https://${LIVE_PATH}`, key: LIVE_PATH, depth: 1, subtitle: 'ada · acme/web' }],
});
const casetta = String(CASETTA.id);
const linkOf = (tabs: FolderTabs, tabId: number): string | undefined => (JSON.parse(tabs.tabs.get(tabId)?.vivExtData ?? '{}') as { vivarcdi?: { bookmarkId?: string } }).vivarcdi?.bookmarkId;
const handlersOf = (seen: string[]): Parameters<VirtualFolders['handle']>[0] => ({
  rename: (id, name): void => void seen.push(`rename ${id} ${name}`),
  open: (id): void => void seen.push(`open ${id}`),
  menu: (id, x, y): void => void seen.push(`menu ${id} ${x} ${y}`),
  activate: (id): boolean => (seen.push(`activate ${id}`), id.endsWith(':connect')),
});

test('draws the live folders after the bookmark folders of their workspace', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  const virtual = VirtualFolders.of(context.document);
  virtual.set(casetta, [liveFolder()]);
  virtual.set(String(WORK.id), [{ ...liveFolder(), id: 'live:other', title: 'Elsewhere' }]);
  await module.start(context);
  await frame();
  assert.deepEqual(titles(dom), ['Jira', 'Pull Requests']);
  assert.equal(rows(dom)[1]?.hasAttribute('data-vivarcdi-live-folder'), true);
  assert.equal(rows(dom)[0]?.hasAttribute('data-vivarcdi-live-folder'), false);
  module.stop();
});

test('shows the rows of a live folder once it is open, with the subtitle under the title', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  VirtualFolders.of(context.document).set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  assert.equal(rows(dom).length, 3);
  const row = rows(dom)[2];
  assert.equal(row?.hasAttribute('data-vivarcdi-link-subtitle'), true);
  assert.deepEqual(row?.descendants().filter((node) => node.className === 'vivarcdi-folders-subtitle').map((node) => node.textContent), ['ada · acme/web']);
  module.stop();
});

test('reveals a live folder that was just created, open', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  const virtual = VirtualFolders.of(context.document);
  virtual.set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  virtual.reveal('live:f1');
  await frame();
  assert.equal(rows(dom).length, 3);
  assert.equal(rows(dom)[1]?.hasAttribute('data-vivarcdi-open'), true);
  module.stop();
});

test('shows the section when only live folders are in the workspace', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup({ ...WORKSPACE_OPTIONS, workspaces: { Casetta: `${BAR}/Work`, Work: '' } });
  VirtualFolders.of(context.document).set(String(WORK.id), [liveFolder()]);
  await module.start(context);
  await frame();
  activate(tabs, 2);
  await frame();
  assert.equal(sectionOf(dom)?.hasAttribute('data-vivarcdi-empty'), false);
  assert.deepEqual(titles(dom), ['Pull Requests']);
  module.stop();
});

test('reports a live folder when it is opened, not when it is closed', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  const seen: string[] = [];
  const virtual = VirtualFolders.of(context.document);
  virtual.handle(handlersOf(seen));
  virtual.set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  rows(dom)[0]?.click();
  await toggleDelay();
  assert.deepEqual(seen, ['open live:f1']);
  module.stop();
});

test('hands the right click on a live folder to its source and leaves bookmark folders to Vivaldi', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  const seen: string[] = [];
  const virtual = VirtualFolders.of(context.document);
  virtual.handle(handlersOf(seen));
  virtual.set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  let prevented = 0;
  const click = (row: DomNode | undefined): void =>
    sectionOf(dom)?.bubble({ type: 'contextmenu', target: row, clientX: 4, clientY: 9, preventDefault: (): number => (prevented += 1), stopPropagation: (): void => undefined } as unknown as Event);
  click(rows(dom)[1]);
  click(rows(dom)[0]);
  assert.deepEqual(seen, ['menu live:f1 4 9']);
  assert.equal(prevented, 1);
  module.stop();
});

test('hands the right click on a live row to its source', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  const seen: string[] = [];
  const virtual = VirtualFolders.of(context.document);
  virtual.handle(handlersOf(seen));
  virtual.set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  let prevented = 0;
  sectionOf(dom)?.bubble({ type: 'contextmenu', target: rows(dom)[2], clientX: 6, clientY: 8, preventDefault: (): number => (prevented += 1), stopPropagation: (): void => undefined } as unknown as Event);
  assert.deepEqual(seen, ['open live:f1', 'menu live:f1:7 6 8']);
  assert.equal(prevented, 1);
  module.stop();
});

test('lets the source take the click on a live row as its own action before opening a tab', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup();
  const seen: string[] = [];
  const virtual = VirtualFolders.of(context.document);
  virtual.handle(handlersOf(seen));
  virtual.set(casetta, [{ kind: 'folder', id: 'live:f1', title: 'Pull Requests', depth: 0, live: true, children: [{ kind: 'link', id: 'live:f1:connect', title: 'Connect GitHub', url: `https://${LIVE_PATH}`, key: LIVE_PATH, depth: 1 }] }]);
  await module.start(context);
  await frame();
  const before = tabs.tabs.size;
  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  rows(dom)[2]?.click();
  await frame();
  assert.deepEqual(seen, ['open live:f1', 'activate live:f1:connect']);
  assert.equal(tabs.tabs.size, before);
  module.stop();
});

test('hands the new name of a live folder to its source and writes no bookmark', async (t) => {
  installFrames(t);
  const chrome = new WritableChrome(WORKSPACE_TREE);
  const { dom, module, context } = workspaceSetup(EDITABLE, chrome);
  const seen: string[] = [];
  const virtual = VirtualFolders.of(context.document);
  virtual.handle(handlersOf(seen));
  virtual.set(casetta, [liveFolder()]);
  await module.start(context);
  await frame();
  rows(dom)[1]?.bubble({ type: 'dblclick', target: rows(dom)[1] } as unknown as Event);
  const field = rows(dom)[1]?.children.find((child) => child.hasAttribute('data-vivarcdi-edit'));
  assert.ok(field);
  field.value = 'Reviews';
  keyOn(field, 'Enter');
  await frame();
  assert.deepEqual(seen, ['rename live:f1 Reviews']);
  assert.deepEqual(chrome.calls.filter((call) => call.startsWith('update')), []);
  module.stop();
});

test('keeps the tab of a live row, then unlinks it when its row is gone', async (t) => {
  installFrames(t);
  const { tabs, module, context } = workspaceSetup();
  tabs.tabs.set(4, { id: 4, windowId: 1, url: `https://${LIVE_PATH}`, vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: 'live:f1:7' } }) });
  const virtual = VirtualFolders.of(context.document);
  await module.start(context);
  await frame();
  assert.equal(linkOf(tabs, 4), 'live:f1:7');
  virtual.set(casetta, [liveFolder()]);
  virtual.markReady();
  await frame();
  assert.equal(linkOf(tabs, 4), 'live:f1:7');
  virtual.set(casetta, []);
  await frame();
  assert.equal(linkOf(tabs, 4), undefined);
  module.stop();
});

test('shows a warning mark with the reason on a live folder', async (t) => {
  installFrames(t);
  const { dom, module, context } = workspaceSetup();
  VirtualFolders.of(context.document).set(casetta, [liveFolder('The token was refused')]);
  await module.start(context);
  await frame();
  const mark = rows(dom)[1]?.children.find((child) => child.hasAttribute('data-vivarcdi-live-warning'));
  assert.equal(mark?.getAttribute('title'), 'The token was refused');
  module.stop();
});

const rowWithId = (dom: DomDocument, attribute: string, id: string): DomNode | undefined =>
  rows(dom).find((row) => row.getAttribute(attribute) === id);

function pressRowMinus(row: DomNode | undefined, attribute: string): void {
  const button = row?.children.find((child) => child.hasAttribute(attribute));
  assert.ok(button);
  button.bubble({
    type: 'click',
    target: button,
    preventDefault: (): void => undefined,
    stopPropagation: (): void => undefined,
    stopImmediatePropagation: (): void => undefined,
  } as unknown as Event);
}

test('closes a link tab from its minus', async (t) => {
  installFrames(t);
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'https://example.com/' },
    { id: 2, url: MAHJONG, vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '11' } }) },
  ]);
  const { dom, module, context } = setup(tabs);
  await module.start(context);
  await frame();
  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  const row = rowWithId(dom, 'data-vivarcdi-link-id', '11');
  assert.ok(row);
  assert.equal(row.hasAttribute('data-vivarcdi-link-open'), true);
  assert.equal(row.properties.get('--vivarcdi-depth'), '2');
  pressRowMinus(row, 'data-vivarcdi-link-minus');
  await frame();
  await frame();
  assert.deepEqual(tabs.actions().filter(([name]) => name === 'remove'), [['remove', 2]]);
  assert.deepEqual(tabs.actions().filter(([name]) => name === 'discard'), []);
  const again = rowWithId(dom, 'data-vivarcdi-link-id', '11');
  assert.ok(again);
  assert.equal(again.hasAttribute('data-vivarcdi-link-open'), false);
  assert.equal(again.properties.get('--vivarcdi-depth'), '1');
  module.stop();
});

test('closes the open link tabs of a folder from its minus and closes the folder', async (t) => {
  installFrames(t);
  const other = 'https://example.org/';
  const bookmarks = recordingChrome(
    bookmarkTree([folder('10', 'Hobbies', [link('11', 'Mahjong Soul', MAHJONG), link('12', 'Other', other)]), folder('20', 'Music')]),
  ).bookmarks;
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'https://example.com/' },
    { id: 2, url: MAHJONG, vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '11' } }) },
    { id: 3, url: other, vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '12' } }) },
  ]);
  const { dom, module, context } = setup(tabs, bookmarks);
  await module.start(context);
  await frame();
  const folderRow = rowWithId(dom, 'data-vivarcdi-folder-id', '10');
  assert.ok(folderRow);
  pressRowMinus(folderRow, 'data-vivarcdi-folder-minus');
  await frame();
  await frame();
  assert.deepEqual(tabs.actions().filter(([name]) => name === 'remove'), [['remove', 2], ['remove', 3]]);
  assert.equal(rowWithId(dom, 'data-vivarcdi-link-id', '11'), undefined);
  assert.equal(rowWithId(dom, 'data-vivarcdi-link-id', '12'), undefined);
  assert.equal(rowWithId(dom, 'data-vivarcdi-folder-id', '10')?.hasAttribute('data-vivarcdi-open'), false);
  assert.ok(rowWithId(dom, 'data-vivarcdi-folder-id', '20'));
  module.stop();
});

test('keeps the workspace of a folder minus when Vivaldi activates another workspace', async (t) => {
  installFrames(t);
  const { tabs, dom, module, context } = workspaceSetup();
  await module.start(context);
  await frame();
  tabs.tabs.set(4, { id: 4, windowId: 1, url: 'https://jira.example/', vivExtData: JSON.stringify({ workspaceId: CASETTA.id, vivarcdi: { bookmarkId: '12' } }) });
  activate(tabs, 4);
  await frame();
  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  const remove = tabs.remove.bind(tabs);
  tabs.remove = async (tabId: number): Promise<void> => {
    await remove(tabId);
    activate(tabs, 3);
  };
  const folderRow = rowWithId(dom, 'data-vivarcdi-folder-id', '11');
  assert.ok(folderRow);
  pressRowMinus(folderRow, 'data-vivarcdi-folder-minus');
  await frame();
  await frame();
  assert.equal(context.activeWorkspace.current, String(CASETTA.id));
  assert.deepEqual(folderTitles(dom), ['Jira']);

  activate(tabs, 3);
  await frame();
  assert.equal(context.activeWorkspace.current, null);
  module.stop();
  context.activeWorkspace.stop();
});

const NESTED_TREE = bookmarkTree([
  folder('10', 'Hobbies', [folder('12', 'Games', [link('13', 'Mahjong Soul', MAHJONG)]), link('11', 'Chess', 'https://chess.example/')]),
]);

test('a click on a folder opens it with its subfolders inside and a second click closes it', async (t) => {
  installFrames(t);
  const tabs = new FolderTabs([{ id: 1, active: true, url: 'https://example.com/' }]);
  const { dom, module, context } = setup(tabs, recordingChrome(NESTED_TREE).bookmarks);
  await module.start(context);
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies']);

  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies', 'Games', 'Chess']);

  rows(dom)[1]?.click();
  await toggleDelay();
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies', 'Games', 'Mahjong Soul', 'Chess']);

  rows(dom)[0]?.click();
  await toggleDelay();
  await toggleDelay();
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies']);

  rows(dom)[0]?.click();
  await toggleDelay();
  await frame();
  assert.deepEqual(titles(dom), ['Hobbies', 'Games', 'Mahjong Soul', 'Chess']);
  module.stop();
  context.activeWorkspace.stop();
});
