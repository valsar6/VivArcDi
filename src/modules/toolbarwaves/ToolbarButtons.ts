import type { ToolbarLists } from './WaveStrategy.js';

/** The ids of the toolbar buttons that the waves place, as Vivaldi names them in its toolbar lists. */
export const ToolbarButtons = {
  workspace: 'WorkspaceButton',
  newTab: 'NewTab',
  tabButton: 'TabButton',
  flexibleSpacer: 'FlexibleSpacer',
  spacer: 'Spacer',
  tabsTrash: 'TabsTrash',
  syncedTabs: 'SyncedTabs',
} as const;

/** Vivaldi's own lists above and below the tab strip, which Still water writes when there is no backup. */
export const VIVALDI_DEFAULT_LISTS: ToolbarLists = {
  before: [ToolbarButtons.workspace],
  after: [ToolbarButtons.newTab, ToolbarButtons.flexibleSpacer, ToolbarButtons.tabButton],
};

/** The preferences that hold the toolbar buttons above and below the tab strip. */
export const TOOLBAR_PREFS = {
  before: 'vivaldi.toolbars.tabbar_before',
  after: 'vivaldi.toolbars.tabbar_after',
} as const;
