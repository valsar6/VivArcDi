/** What the page says of a module. */
export interface FeatureText {
  readonly name: string;
  readonly explanation: string;
}

/** What each module of `config.json` is called and does; one without a text is named after its id. */
export const FEATURE_TEXTS: Readonly<Record<string, FeatureText>> = {
  'activation-marker': {
    name: 'Window marker',
    explanation: 'Marks the window so the other features can style it.',
  },
  'favorites-grid': {
    name: 'Favorites as tiles',
    explanation: 'Shows your favorites as a grid of tiles above the tabs.',
  },
  'unread-dot': {
    name: 'Unread dot',
    explanation: 'Shows a dot on a favorite or pinned tile when its page has unread items in the title. Applies when the window starts again.',
  },
  'drag-split': {
    name: 'Drag to split view',
    explanation: 'Drops a link or a favorite on the edge of the page to see both side by side.',
  },
  peek: {
    name: 'Peek',
    explanation: 'Opens a link in a floating preview window.',
  },
  'reopen-pinned': {
    name: 'Reopen pinned tabs',
    explanation: 'Reopens a pinned tab at its saved address.',
  },
  'bookmark-folders': {
    name: 'Bookmark folders as tab folders',
    explanation: 'Keeps bookmark folders as folders of tabs in each workspace.',
  },
  'live-folders': {
    name: 'Live Folders',
    explanation: 'Fills folders with live lists, such as your open pull requests.',
  },
  'folder-preview': {
    name: 'Folder preview',
    explanation: 'Previews the tabs of a folder when you point at it.',
  },
  'pinned-tabs': {
    name: 'Arc pinned tabs',
    explanation: 'Draws pinned tabs the way Arc does.',
  },
  'space-header': {
    name: 'Workspace name above the tabs',
    explanation: 'Shows the icon and name of the workspace above its tabs.',
  },
  'today-archive': {
    name: 'Archive of old tabs',
    explanation: 'Archives tabs you have not used today.',
  },
  'copy-url': {
    name: 'Copy address shortcut',
    explanation: 'Copies the address of the active tab with a shortcut.',
  },
  'address-actions': {
    name: 'Copy and share in the address bar',
    explanation: 'Adds copy and share actions to the address bar.',
  },
  'call-pip': {
    name: 'Calls in a small window',
    explanation: 'Opens a call in a small picture-in-picture window.',
  },
  incognito: {
    name: 'Private window look',
    explanation: 'Gives private windows their own look.',
  },
  'little-arc': {
    name: 'Little Arc',
    explanation: 'Opens external links in a small window that goes away.',
  },
  'column-scroll': {
    name: 'Scroll the tab columns',
    explanation: 'Scrolls the tab columns with the pointer.',
  },
  'sidebar-look': {
    name: 'Arc look',
    explanation: 'Gives the sidebar and tab bar the Arc look.',
  },
  'space-theme': {
    name: 'Colors for each workspace',
    explanation: 'Gives each workspace its own colors. Needs the Arc look.',
  },
  'toolbar-waves': {
    name: 'Tab bar layouts',
    explanation: 'Lays out the tab bar buttons in one of the wave layouts.',
  },
  'workspace-label': {
    name: 'Option to hide the workspace name',
    explanation: 'Hides the workspace name on its button when the page asks for it.',
  },
  'settings-page': {
    name: 'Settings button and shortcut',
    explanation: 'Opens VivArcDi Settings with a shortcut.',
  },
  'single-column': {
    name: 'One column',
    explanation: 'Keeps one column: Library and a + menu in place of the panel bar.',
  },
  'workspace-sync': {
    name: 'Workspaces in step across windows',
    explanation: 'Keeps your workspaces in step across windows.',
  },
};
