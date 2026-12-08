import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import type { NoticeBoard } from '../../../src/core/dom/Notices.js';
import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SingleColumn } from '../../../src/modules/singlecolumn/SingleColumn.js';
import { PlusButton } from '../../../src/modules/singlecolumn/PlusButton.js';
import { PlusMenu, NEW_FOLDER_OFF_TEXT, NEW_MENU_LABEL, NEW_SPACE_FAILED_TEXT } from '../../../src/modules/singlecolumn/PlusMenu.js';
import { MENU_ITEM_ATTRIBUTE } from '../../../src/shared/library/LibraryEntries.js';
import { FolderCommands } from '../../../src/shared/links/FolderCommands.js';
import { ElementGestures } from '../../../src/shared/spaces/ElementGestures.js';
import type { ViewWindow } from '../../../src/shared/spaces/ElementGestures.js';
import type { MenuParts, MenuResult } from '../../../src/shared/spaces/MenuCommand.js';
import { MenuWarnings } from '../../../src/shared/spaces/MenuWarnings.js';
import { Poll } from '../../../src/shared/spaces/Poll.js';
import { QuietMoment } from '../../../src/shared/spaces/QuietMoment.js';
import { WorkspaceCreator } from '../../../src/shared/spaces/WorkspaceCreator.js';
import { WorkspaceMenu } from '../../../src/shared/spaces/WorkspaceMenu.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomDocument, DomNode } from '../../core/dom.js';
import { immediateFrames } from '../folders/fakes.js';
import { CountingSink, FakeNames } from '../workspacesync/fakes.js';
import { catalog, fakeView, FakeVivaldiMenu } from '../../shared/spaces/popup.js';
import { context, MenuDocument, MenuNode, noTimers, SELECTOR_VALUES, withObserver } from './fakes.js';
import type { PanelButton } from './fakes.js';

const NEW_TAB_SELECTOR = '[data-vivarcdi-newtab]';
const PLUS_SELECTORS = { ...SELECTOR_VALUES, tabBarNewTabButton: NEW_TAB_SELECTOR };
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

let restore = (): void => undefined;

beforeEach(() => {
  restore = withObserver();
});

afterEach(() => restore());

const noticeBoard = (shown: Array<[string, string]>): NoticeBoard => ({
  show: (text: string, kind = 'ok'): void => {
    shown.push([text, kind]);
  },
  once: (): void => undefined,
});

const plusContext = (document: MenuDocument): ModuleContext => ({
  ...context(document, [], PLUS_SELECTORS),
  notices: noticeBoard([]),
  prefs: {} as unknown as BrowserPrefs,
});

class PlusDocument extends MenuDocument {
  public readonly tabBar = new MenuNode('div', this);
  public tabs: MenuNode[] = [];

  constructor() {
    super();
    this.browser.append(this.tabBar);
  }

  public addNewTab(tabindex?: string): MenuNode {
    const button = new MenuNode('button', this);
    button.setAttribute('data-vivarcdi-newtab', '');
    if (tabindex !== undefined) {
      button.setAttribute('tabindex', tabindex);
    }
    this.tabBar.append(button);
    this.tabs.push(button);
    return button;
  }

  public replaceNewTab(tabindex?: string): MenuNode {
    this.tabs.forEach((button) => button.remove());
    this.tabs = [];
    return this.addNewTab(tabindex);
  }

  public override querySelectorAll(selector: string): PanelButton[] {
    return selector === NEW_TAB_SELECTOR ? (this.tabs as unknown as PanelButton[]) : super.querySelectorAll(selector);
  }
}

const fire = (document: DomDocument, type: string, event: Record<string, unknown>): boolean => {
  let prevented = false;
  document.emit(type, {
    preventDefault: (): void => {
      prevented = true;
    },
    stopPropagation: (): void => undefined,
    ...event,
  });
  return prevented;
};

const instantPoll = (): Poll => {
  let now = 0;
  return new Poll({ now: () => now, sleep: async (delayMs): Promise<void> => void (now += delayMs) });
};

const creatorOver = (vivaldi: FakeVivaldiMenu): WorkspaceCreator => {
  const poll = instantPoll();
  const sink = new CountingSink();
  const warnings = new MenuWarnings(new Logger('test', sink));
  const gestures = new ElementGestures(fakeView as unknown as ViewWindow);
  const menu = new WorkspaceMenu(vivaldi.document, catalog, { gestures, poll, editor: { openEditor: async (): Promise<boolean> => false }, warnings });
  const parts: MenuParts = { menu, quiet: new QuietMoment(vivaldi.document), names: new FakeNames({}), poll, warnings };
  return new WorkspaceCreator(parts);
};

const failingCreator = (result: MenuResult): Pick<WorkspaceCreator, 'openForm'> => ({
  openForm: async (): Promise<MenuResult> => result,
});

interface Setup {
  document: PlusDocument;
  newTab: MenuNode;
  presses: Element[];
  requested: number[];
  shown: Array<[string, string]>;
  vivaldi: FakeVivaldiMenu;
  menu: PlusMenu;
}

function setUp(): Setup {
  const document = new PlusDocument();
  const newTab = document.addNewTab();
  const presses: Element[] = [];
  const requested: number[] = [];
  const folders = FolderCommands.of(document);
  folders.onNewFolder(() => void requested.push(1));
  const shown: Array<[string, string]> = [];
  const vivaldi = new FakeVivaldiMenu(new FakeNames({ '7': 'Casetta', '8': 'Work' }));
  const menu = new PlusMenu({
    document: asDocument(document),
    parent: (): Element => asElement(document.browser),
    selector: NEW_TAB_SELECTOR,
    gestures: { click: (element): void => void presses.push(element) },
    folders,
    creator: creatorOver(vivaldi),
    notices: noticeBoard(shown),
    timers: noTimers,
  });
  menu.start();
  return { document, newTab, presses, requested, shown, vivaldi, menu };
}

const plusMenuOf = (document: PlusDocument): DomNode => {
  const menu = document.menu('new');
  assert.ok(menu);
  return menu;
};

const plusItem = (document: PlusDocument, id: string): DomNode => {
  const item = plusMenuOf(document).descendants().find((node) => node.getAttribute(MENU_ITEM_ATTRIBUTE) === id);
  assert.ok(item, `no item ${id}`);
  return item;
};

const labelOf = (item: DomNode): string => item.children.map((child) => child.textContent).join('');

test('the plus menu offers tab folder and space', async () => {
  const { document, newTab, presses, requested, shown, vivaldi, menu } = setUp();
  assert.equal(fire(document, 'click', { target: newTab, button: 0 }), true);
  assert.equal(newTab.getAttribute('aria-haspopup'), 'menu');
  assert.equal(newTab.getAttribute('aria-expanded'), 'true');
  const items = plusMenuOf(document).descendants().filter((node) => node.hasAttribute(MENU_ITEM_ATTRIBUTE));
  assert.deepEqual(
    items.map((item) => item.getAttribute(MENU_ITEM_ATTRIBUTE)),
    ['new-tab', 'new-folder', 'new-space'],
  );
  assert.deepEqual(
    items.map((item) => labelOf(item)),
    ['New tab', 'New folder', 'New space'],
  );
  assert.equal(plusMenuOf(document).getAttribute('aria-label'), NEW_MENU_LABEL);

  plusItem(document, 'new-tab').click();
  assert.deepEqual(presses, [newTab]);
  assert.equal(document.menu('new'), undefined);
  assert.equal(newTab.getAttribute('aria-expanded'), 'false');

  fire(document, 'click', { target: newTab, button: 0 });
  plusItem(document, 'new-folder').click();
  assert.deepEqual(requested, [1]);
  assert.equal(document.menu('new'), undefined);

  const before = vivaldi.title;
  assert.equal(before, null);
  fire(document, 'click', { target: newTab, button: 0 });
  plusItem(document, 'new-space').click();
  await settle();
  const opened = vivaldi.title;
  assert.ok(opened);
  assert.equal(opened.typed, '');
  assert.equal(vivaldi.closed, false);
  assert.deepEqual(vivaldi.save?.events, []);
  assert.deepEqual(shown, []);
  menu.stop();
});

test('the plus menu opens with enter and space', () => {
  const { document, newTab, menu } = setUp();
  assert.equal(fire(document, 'keydown', { target: newTab, key: 'Enter' }), true);
  assert.ok(document.menu('new'));
  assert.equal(fire(document, 'keyup', { target: newTab, key: 'Enter' }), true);
  plusItem(document, 'new-tab').click();
  assert.equal(fire(document, 'keydown', { target: newTab, key: ' ' }), true);
  assert.ok(document.menu('new'));
  assert.equal(fire(document, 'keydown', { target: newTab, key: 'Enter', ctrlKey: true }), false);
  menu.stop();
});

test('a modified or non-primary click reaches Vivaldi', () => {
  const document = new PlusDocument();
  const newTab = document.addNewTab();
  const activated: Element[] = [];
  const pressed: Element[] = [];
  const plus = new PlusButton({
    document: asDocument(document),
    selector: NEW_TAB_SELECTOR,
    activate: (button): void => void activated.push(button),
    gestures: { click: (element): void => void pressed.push(element) },
  });
  plus.start();
  for (const modifier of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
    assert.equal(fire(document, 'click', { target: newTab, button: 0, ...modifier }), false);
  }
  const elsewhere = document.createElement('div');
  assert.equal(fire(document, 'click', { target: elsewhere, button: 0 }), false);
  assert.deepEqual(activated, []);
  assert.equal(fire(document, 'click', { target: newTab, button: 0 }), true);
  assert.deepEqual(activated, [newTab]);
  assert.equal(plus.passThrough(), true);
  assert.deepEqual(pressed, [newTab]);
  newTab.remove();
  assert.equal(plus.passThrough(), false);
  plus.stop();
  assert.equal([...document.listeners.values()].flat().length, 0);
});

test('new folder is disabled without bookmark folders', () => {
  const document = new PlusDocument();
  const newTab = document.addNewTab();
  const menu = new PlusMenu({
    document: asDocument(document),
    parent: (): Element => asElement(document.browser),
    selector: NEW_TAB_SELECTOR,
    gestures: { click: (): void => undefined },
    folders: FolderCommands.of({}),
    creator: failingCreator('done'),
    notices: noticeBoard([]),
    timers: noTimers,
  });
  menu.start();
  fire(document, 'click', { target: newTab, button: 0 });
  const item = plusItem(document, 'new-folder');
  assert.equal(item.getAttribute('aria-disabled'), 'true');
  assert.equal(item.getAttribute('title'), NEW_FOLDER_OFF_TEXT);
  menu.stop();
});

test('the new space failure shows a notice', async () => {
  const document = new PlusDocument();
  const newTab = document.addNewTab();
  const shown: Array<[string, string]> = [];
  const menu = new PlusMenu({
    document: asDocument(document),
    parent: (): Element => asElement(document.browser),
    selector: NEW_TAB_SELECTOR,
    gestures: { click: (): void => undefined },
    folders: FolderCommands.of(document),
    creator: failingCreator('failed'),
    notices: noticeBoard(shown),
    timers: noTimers,
  });
  menu.start();
  fire(document, 'click', { target: newTab, button: 0 });
  plusItem(document, 'new-space').click();
  await settle();
  assert.deepEqual(shown, [[NEW_SPACE_FAILED_TEXT, 'error']]);
  menu.stop();
});

test('the new tab button is reachable with tab while the module is on', async () => {
  const document = new PlusDocument();
  const watches: Array<() => void> = [];
  const watch: SubtreeWatcher = (_target, onChange) => {
    watches.push(onChange);
    return (): void => undefined;
  };
  const vivaldiTab = document.addNewTab('-1');
  const module = new SingleColumn({ frames: immediateFrames, timers: noTimers, watch });
  module.start(plusContext(document));
  assert.equal(vivaldiTab.getAttribute('tabindex'), '0');

  vivaldiTab.setAttribute('tabindex', '-1');
  watches.forEach((run) => run());
  await settle();
  assert.equal(vivaldiTab.getAttribute('tabindex'), '0');

  const redrawn = document.replaceNewTab();
  watches.forEach((run) => run());
  await settle();
  assert.equal(redrawn.getAttribute('tabindex'), '0');

  module.stop();
  assert.equal(redrawn.getAttribute('tabindex'), null);

  const kept = document.addNewTab('-1');
  const second = new SingleColumn({ frames: immediateFrames, timers: noTimers, watch });
  second.start(plusContext(document));
  assert.equal(kept.getAttribute('tabindex'), '0');
  second.stop();
  assert.equal(kept.getAttribute('tabindex'), '-1');
});
