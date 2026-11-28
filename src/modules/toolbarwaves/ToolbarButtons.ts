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

/** The buttons a wave arranges; every other button of the lists, such as the address field, is left to the user. */
export const LAYOUT_BUTTONS: readonly string[] = [
  ToolbarButtons.workspace,
  ToolbarButtons.newTab,
  ToolbarButtons.tabButton,
  ToolbarButtons.flexibleSpacer,
  ToolbarButtons.spacer,
  ToolbarButtons.tabsTrash,
  ToolbarButtons.syncedTabs,
  'Divider',
  'PanelWidthSpacer',
];

/** The id of the address field, which a wave must never remove from the lists. */
export const ADDRESS_FIELD_BUTTON = 'AddressField';

/** The navigation buttons of Vivaldi's address bar, which a wave puts before the address field when the tab bar holds it. */
export const NAVIGATION_BUTTONS: readonly string[] = ['Back', 'Forward', 'Reload'];

/** The buttons that no wave writes: the preset waves leave them out, and the backup keeps them. */
export const DROPPED_BUTTONS: readonly string[] = ['Extensions'];
