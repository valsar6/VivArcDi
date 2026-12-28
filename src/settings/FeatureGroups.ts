export const GROUP_IDS = ['sidebar', 'address-bar', 'tabs', 'pages', 'system', 'neutral'] as const;

export type GroupId = (typeof GROUP_IDS)[number];

/** What the page shows of a group: its name and the path of the glyph drawn in the icon square. */
export interface GroupStyle {
  readonly name: string;
  readonly glyph: string;
}

const MODULES_BY_GROUP: Record<Exclude<GroupId, 'neutral'>, readonly string[]> = {
  sidebar: ['sidebar-look', 'space-theme', 'column-scroll', 'space-header', 'favorites-grid', 'pinned-tabs', 'single-column', 'unread-dot'],
  'address-bar': ['address-actions', 'copy-url', 'little-arc'],
  tabs: ['drag-split', 'peek', 'reopen-pinned', 'toolbar-waves', 'workspace-label', 'activation-marker'],
  pages: ['bookmark-folders', 'live-folders', 'folder-preview', 'today-archive'],
  system: ['call-pip', 'incognito', 'workspace-sync', 'settings-page'],
};

export const GROUP_STYLES: Record<GroupId, GroupStyle> = {
  sidebar: { name: 'Sidebar', glyph: 'M3 3h4v10H3zM9 3h4v10H9z' },
  'address-bar': { name: 'Address bar', glyph: 'M2 6h12v4H2zM4 8h5' },
  tabs: { name: 'Tabs', glyph: 'M2 5h5l1 1h6v7H2z' },
  pages: { name: 'Pages', glyph: 'M4 2h6l3 3v9H4zM10 2v3h3' },
  system: { name: 'System', glyph: 'M8 2v6M4.5 4.5a5 5 0 1 0 7 0' },
  neutral: { name: 'Other', glyph: 'M3 8h10M8 3v10' },
};

const GROUP_OF_MODULE = new Map<string, GroupId>(
  Object.entries(MODULES_BY_GROUP).flatMap(([group, ids]) => ids.map((id): [string, GroupId] => [id, group as GroupId])),
);

/**
 * @param moduleId The id of a module of `config.json`.
 * @returns The group of the module, or `neutral` when the table does not list it.
 */
export function groupOf(moduleId: string): GroupId {
  return GROUP_OF_MODULE.get(moduleId) ?? 'neutral';
}
