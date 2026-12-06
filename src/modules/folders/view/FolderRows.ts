import type { LabelIcon, LinkLabel } from '../../../core/browser/LinkLabels.js';
import type { FolderEntry, LinkEntry, TreeEntry } from '../../../shared/links/FolderEntries.js';
import { FolderTree } from '../../../shared/links/FolderTree.js';
import type { LinkRef, OpenTab } from '../../../shared/links/OpenLinks.js';

export interface FolderRow {
  kind: 'folder';
  id: string;
  title: string;
  depth: number;
  open: boolean;
  /** Set on a live folder. */
  live?: true;
  /** Why the last refresh of a live folder failed. */
  warning?: string;
  /** The symbol or emoji the user chose for a bookmark folder. */
  icon?: LabelIcon;
}

export interface LinkRow {
  kind: 'link';
  id: string;
  title: string;
  url: string;
  key: string;
  depth: number;
  /** The tab that shows the link, if any. */
  tab: OpenTab | undefined;
  /** A second line under the title. */
  subtitle?: string;
  /** The emoji or symbol the user chose. */
  icon?: LabelIcon;
  /** The favicon read again from the site, drawn when there is no icon. */
  favicon?: string;
}

export type Row = FolderRow | LinkRow;

export interface RowSources {
  isOpen: (folderId: string) => boolean;
  tabFor: (link: LinkRef) => OpenTab | undefined;
  /** The name and icon the user gave a link, by link id. */
  labels?: (linkId: string) => LinkLabel | undefined;
}

export class FolderRows {
  /**
   * Decides which rows the section shows. An open folder shows its children. A closed folder shows
   * none of them, except the links that have an open tab, which stay below it, one level in, so
   * that what is in use is always visible. A link whose tab shows another page of the web takes
   * that page's title, and a name the user gave it wins over both. When the space is collapsed, only the links that have an open tab are shown,
   * at the depth they have below a closed folder, and no folder row.
   *
   * @param entries The tree of folders and links.
   * @param sources Which folders are open and which links have a tab.
   * @param collapsed Whether the space is collapsed.
   * @returns The rows, top to bottom.
   */
  public static build(entries: TreeEntry[], sources: RowSources, collapsed = false): Row[] {
    if (collapsed) {
      return FolderRows.#collapsed(entries, sources);
    }
    return entries.flatMap((entry) => (entry.kind === 'link' ? [FolderRows.#link(entry, entry.depth, sources)] : FolderRows.#folder(entry, sources)));
  }

  static #collapsed(entries: TreeEntry[], sources: RowSources): Row[] {
    return entries.flatMap((entry) =>
      entry.kind === 'link' ? (sources.tabFor(entry) === undefined ? [] : [FolderRows.#link(entry, entry.depth, sources)]) : FolderRows.#staying(entry, sources),
    );
  }

  static #folder(folder: FolderEntry, sources: RowSources): Row[] {
    const open = sources.isOpen(folder.id);
    const own: FolderRow = {
      kind: 'folder',
      id: folder.id,
      title: folder.title,
      depth: folder.depth,
      open,
      ...(folder.live === undefined ? {} : { live: folder.live }),
      ...(folder.warning === undefined ? {} : { warning: folder.warning }),
      ...FolderRows.#folderLooks(folder, sources),
    };
    if (open) {
      return [own, ...FolderRows.build(folder.children, sources)];
    }
    return [own, ...FolderRows.#staying(folder, sources)];
  }

  static #folderLooks(folder: FolderEntry, sources: RowSources): Pick<FolderRow, 'icon'> {
    const icon = folder.live === undefined ? sources.labels?.(folder.id)?.icon : undefined;
    return icon === undefined ? {} : { icon };
  }

  static #staying(folder: FolderEntry, sources: RowSources): LinkRow[] {
    const open = FolderTree.links(folder.children).filter((link) => sources.tabFor(link) !== undefined);
    return open.map((link) => FolderRows.#link(link, folder.depth + 1, sources));
  }

  static #link(link: LinkEntry, depth: number, sources: RowSources): LinkRow {
    const tab = sources.tabFor(link);
    const label = sources.labels?.(link.id);
    return {
      kind: 'link',
      id: link.id,
      title: label?.name ?? FolderRows.#shownTitle(link, tab),
      url: link.url,
      key: link.key,
      depth,
      tab,
      ...(link.subtitle === undefined ? {} : { subtitle: link.subtitle }),
      ...FolderRows.#looks(label),
    };
  }

  static #looks(label: LinkLabel | undefined): Pick<LinkRow, 'icon' | 'favicon'> {
    return { ...(label?.icon === undefined ? {} : { icon: label.icon }), ...(label?.favicon === undefined ? {} : { favicon: label.favicon }) };
  }

  static #shownTitle(link: LinkEntry, tab: OpenTab | undefined): string {
    const otherTitle = tab !== undefined && tab.key !== link.key ? tab.title : undefined;
    return otherTitle !== undefined && otherTitle !== '' ? otherTitle : link.title;
  }
}
