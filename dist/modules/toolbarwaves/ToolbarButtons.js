const ToolbarButtons = {
  workspace: "WorkspaceButton",
  newTab: "NewTab",
  tabButton: "TabButton",
  flexibleSpacer: "FlexibleSpacer",
  spacer: "Spacer",
  tabsTrash: "TabsTrash",
  syncedTabs: "SyncedTabs"
};
const VIVALDI_DEFAULT_LISTS = {
  before: [ToolbarButtons.workspace],
  after: [ToolbarButtons.newTab, ToolbarButtons.flexibleSpacer, ToolbarButtons.tabButton]
};
const TOOLBAR_PREFS = {
  before: "vivaldi.toolbars.tabbar_before",
  after: "vivaldi.toolbars.tabbar_after"
};
const LAYOUT_BUTTONS = [
  ToolbarButtons.workspace,
  ToolbarButtons.newTab,
  ToolbarButtons.tabButton,
  ToolbarButtons.flexibleSpacer,
  ToolbarButtons.spacer,
  ToolbarButtons.tabsTrash,
  ToolbarButtons.syncedTabs,
  "Divider",
  "PanelWidthSpacer"
];
const ADDRESS_FIELD_BUTTON = "AddressField";
const NAVIGATION_BUTTONS = ["Back", "Forward", "Reload"];
const DROPPED_BUTTONS = ["Extensions"];
export {
  ADDRESS_FIELD_BUTTON,
  DROPPED_BUTTONS,
  LAYOUT_BUTTONS,
  NAVIGATION_BUTTONS,
  TOOLBAR_PREFS,
  ToolbarButtons,
  VIVALDI_DEFAULT_LISTS
};
