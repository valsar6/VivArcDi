import type { Driver } from '../Driver.js';
import { quoteForJavaScriptSource } from '../JavaScriptSource.js';

export interface SelectorState {
  enter(driver: Driver): Promise<void>;
  leave(driver: Driver): Promise<void>;
}

export interface NotChecked {
  notChecked: string;
}

export type StateMap = Record<string, string | NotChecked>;

export const DEFAULT_STATE = 'default';

const setActivePinned = (pinned: boolean): string =>
  `chrome.tabs.query({ active: true, currentWindow: true })
    .then(([tab]) => chrome.tabs.update(tab.id, { pinned: ${pinned} }))`;

const CLOSE_WAIT_MS = 1_000;

async function openWorkspacePopup(driver: Driver): Promise<void> {
  const popup = driver.selector('workspacePopup');
  if (!(await driver.exists(popup))) {
    await driver.click(driver.selector('workspaceButton'));
  }
  await driver.waitForElement(popup);
}

async function closeWorkspacePopup(driver: Driver): Promise<void> {
  const absent = `!document.querySelector(${quoteForJavaScriptSource(driver.selector('workspacePopup'))})`;
  await driver.press('Escape');
  const closed = await driver.waitFor(absent, CLOSE_WAIT_MS).then(() => true, () => false);
  if (!closed) {
    await driver.click(driver.selector('workspaceButton'));
    await driver.waitFor(absent);
  }
}

const RIPPLE_LISTS = {
  before: ['WorkspaceButton', 'FlexibleSpacer', 'TabsTrash', 'TabButton'],
  after: [] as string[],
};

const VIVALDI_LISTS = {
  before: ['WorkspaceButton'],
  after: ['NewTab', 'FlexibleSpacer', 'TabButton'],
};

const ADDRESS_LISTS = {
  before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'AddressField', 'Spacer'],
  after: [] as string[],
};

const writeLists = (lists: { before: string[]; after: string[] }): string =>
  `vivaldi.prefs.set({ path: 'vivaldi.toolbars.tabbar_before', value: ${JSON.stringify(lists.before)} });
   vivaldi.prefs.set({ path: 'vivaldi.toolbars.tabbar_after', value: ${JSON.stringify(lists.after)} })`;

/**
 * The interface states some selectors need, each with the way into it and back out.
 */
export const SELECTOR_STATES: Record<string, SelectorState> = {
  [DEFAULT_STATE]: { enter: () => Promise.resolve(), leave: () => Promise.resolve() },
  'pinned-tab': {
    enter: async (driver) => {
      await driver.evaluate(setActivePinned(true));
      await driver.waitForElement(driver.selector('pinnedTab'));
    },
    leave: async (driver) => {
      await driver.evaluate(setActivePinned(false));
    },
  },
  'web-panel-form': {
    enter: async (driver) => {
      await driver.click(driver.selector('panelAddButton'));
      await driver.waitForElement(driver.selector('panelAddressField'));
    },
    leave: async (driver) => {
      await driver.evaluate(`document.querySelector('.CustomizePanelPopup button.close')?.click()`);
    },
  },
  'toolbar-trash': {
    enter: async (driver) => {
      await driver.evaluate(writeLists(RIPPLE_LISTS));
      await driver.waitForElement(driver.selector('trashButton'));
    },
    leave: async (driver) => {
      await driver.evaluate(writeLists(VIVALDI_LISTS));
    },
  },
  'address-in-tab-bar': {
    enter: async (driver) => {
      await driver.evaluate(writeLists(ADDRESS_LISTS));
      await driver.waitForElement(driver.selector('addressFieldBox'));
    },
    leave: async (driver) => {
      await driver.evaluate(writeLists(VIVALDI_LISTS));
    },
  },
  'workspace-popup': { enter: openWorkspacePopup, leave: closeWorkspacePopup },
  'workspace-editor': {
    enter: async (driver) => {
      await openWorkspacePopup(driver);
      await driver.click(driver.selector('workspaceCreate'));
      await driver.waitForElement(driver.selector('workspaceForm'));
    },
    leave: closeWorkspacePopup,
  },
};
