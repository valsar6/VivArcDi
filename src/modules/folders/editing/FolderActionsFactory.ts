import type { BookmarkNode } from '../../../core/browser/bookmarks/BookmarkNode.js';
import type { SubmenuItem } from '../../../core/dom/ContextMenu.js';
import type { ModuleContext } from '../../../core/boot/Module.js';
import { TabDataWriter } from '../../../core/tabs/TabDataWriter.js';
import type { ToastKind } from '../../../core/dom/Toast.js';
import { LinkLabels } from '../../../core/browser/LinkLabels.js';
import { IconPicker } from '../../../shared/icons/IconPicker.js';
import { IconSymbols } from '../../../shared/icons/IconSymbols.js';
import { BookmarkCopier } from '../../../shared/linkmenu/BookmarkCopier.js';
import { BookmarkTrash } from './BookmarkTrash.js';
import { FolderDeletion } from './FolderDeletion.js';
import { FolderDuplication } from './FolderDuplication.js';
import { FolderLinkTabs } from './FolderLinkTabs.js';
import { FolderIcons } from './FolderIcons.js';
import { NestedFolders } from './NestedFolders.js';
import { FolderRelocation } from './FolderRelocation.js';
import type { FolderActions } from './FolderMenuItems.js';
import type { EditingSources } from './FolderEditing.js';
import type { WorkspaceFavorites } from '../favoritelinks/WorkspaceFavorites.js';
import type { FolderSectionView } from '../view/FolderSectionView.js';

export interface FolderActionsDependencies {
  context: ModuleContext;
  view: Pick<FolderSectionView, 'edit' | 'element'>;
  sources: EditingSources;
  favorites: Pick<WorkspaceFavorites, 'addFolder'>;
  notify: (text: string, kind?: ToastKind) => void;
}

type Notify = FolderActionsDependencies['notify'];

export class FolderActionsFactory {
  /**
   * Builds what the items of the folder menu do: New Nested Folder, rename, Duplicate, Move to and Delete.
   *
   * @param dependencies What the actions collaborate with.
   * @returns The actions.
   */
  public static create({ context, view, sources, favorites, notify }: FolderActionsDependencies): FolderActions {
    const { bookmarkWriter, logger } = context;
    const linkTabs = new FolderLinkTabs({ tabs: context.tabs });
    const labels = LinkLabels.of(context.storage, logger);
    const duplication = new FolderDuplication({ writer: bookmarkWriter, copier: new BookmarkCopier(bookmarkWriter), labels, notify, logger });
    const relocation = FolderActionsFactory.#relocation(context, sources, linkTabs, notify);
    const deletion = FolderActionsFactory.#deletion(context, sources, linkTabs, notify);
    const icons = FolderActionsFactory.#icons(context, view);
    const nested = new NestedFolders({ favorites, openFolders: sources.openFolders, redraw: sources.redraw, view, notify });
    return {
      newNested: (folderId): void => void nested.create(folderId),
      changeIcon: (folderId): void => void icons.change(folderId),
      canNest: (depth): boolean => depth + 1 < sources.maxDepth,
      rename: (folderId): void => view.edit(folderId),
      duplicate: (folderId): void => void duplication.duplicate(folderId),
      moveTo: (folderId): SubmenuItem | null => relocation.submenu(folderId),
      remove: (folderId): void => void deletion.delete(folderId),
    };
  }

  static #icons({ document, selectors, storage, logger }: ModuleContext, view: Pick<FolderSectionView, 'element'>): FolderIcons {
    const parent = (): Element => document.querySelector(selectors.get('browser')) ?? document.body;
    return new FolderIcons({
      section: (): Element => view.element,
      picker: new IconPicker({ document, parent, symbols: IconSymbols.all() }),
      labels: LinkLabels.of(storage, logger),
    });
  }

  static #relocation(context: ModuleContext, sources: EditingSources, linkTabs: FolderLinkTabs, notify: Notify): FolderRelocation {
    const { tabs, bookmarkWriter, logger } = context;
    return new FolderRelocation({
      writer: bookmarkWriter,
      linkTabs,
      tabData: TabDataWriter.of(tabs),
      names: sources.names,
      active: sources.active,
      roots: sources.roots,
      openFolders: sources.openFolders,
      closing: sources.closing,
      notify,
      logger,
    });
  }

  static #deletion(context: ModuleContext, sources: EditingSources, linkTabs: FolderLinkTabs, notify: Notify): FolderDeletion {
    const { tabs, bookmarkWriter, logger } = context;
    return new FolderDeletion({
      writer: bookmarkWriter,
      linkTabs,
      trash: new BookmarkTrash({ tree: (): Promise<BookmarkNode[]> => bookmarkWriter.tree() }),
      tabs,
      openFolders: sources.openFolders,
      active: sources.active,
      closing: sources.closing,
      redraw: sources.redraw,
      notify,
      logger,
    });
  }
}
