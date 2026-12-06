import { TabDataWriter } from "../../../core/tabs/TabDataWriter.js";
import { LinkLabels } from "../../../core/browser/LinkLabels.js";
import { IconPicker } from "../../../shared/icons/IconPicker.js";
import { IconSymbols } from "../../../shared/icons/IconSymbols.js";
import { BookmarkCopier } from "../../../shared/linkmenu/BookmarkCopier.js";
import { BookmarkTrash } from "./BookmarkTrash.js";
import { FolderDeletion } from "./FolderDeletion.js";
import { FolderDuplication } from "./FolderDuplication.js";
import { FolderLinkTabs } from "./FolderLinkTabs.js";
import { FolderIcons } from "./FolderIcons.js";
import { NestedFolders } from "./NestedFolders.js";
import { FolderRelocation } from "./FolderRelocation.js";
class FolderActionsFactory {
  /**
   * Builds what the items of the folder menu do: New Nested Folder, rename, Duplicate, Move to and Delete.
   *
   * @param dependencies What the actions collaborate with.
   * @returns The actions.
   */
  static create({ context, view, sources, favorites, notify }) {
    const { bookmarkWriter, logger } = context;
    const linkTabs = new FolderLinkTabs({ tabs: context.tabs });
    const labels = LinkLabels.of(context.storage, logger);
    const duplication = new FolderDuplication({ writer: bookmarkWriter, copier: new BookmarkCopier(bookmarkWriter), labels, notify, logger });
    const relocation = FolderActionsFactory.#relocation(context, sources, linkTabs, notify);
    const deletion = FolderActionsFactory.#deletion(context, sources, linkTabs, notify);
    const icons = FolderActionsFactory.#icons(context, view);
    const nested = new NestedFolders({ favorites, openFolders: sources.openFolders, redraw: sources.redraw, view, notify });
    return {
      newNested: (folderId) => void nested.create(folderId),
      changeIcon: (folderId) => void icons.change(folderId),
      canNest: (depth) => depth + 1 < sources.maxDepth,
      rename: (folderId) => view.edit(folderId),
      duplicate: (folderId) => void duplication.duplicate(folderId),
      moveTo: (folderId) => relocation.submenu(folderId),
      remove: (folderId) => void deletion.delete(folderId)
    };
  }
  static #icons({ document, selectors, storage, logger }, view) {
    const parent = () => document.querySelector(selectors.get("browser")) ?? document.body;
    return new FolderIcons({
      section: () => view.element,
      picker: new IconPicker({ document, parent, symbols: IconSymbols.all() }),
      labels: LinkLabels.of(storage, logger)
    });
  }
  static #relocation(context, sources, linkTabs, notify) {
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
      logger
    });
  }
  static #deletion(context, sources, linkTabs, notify) {
    const { tabs, bookmarkWriter, logger } = context;
    return new FolderDeletion({
      writer: bookmarkWriter,
      linkTabs,
      trash: new BookmarkTrash({ tree: () => bookmarkWriter.tree() }),
      tabs,
      openFolders: sources.openFolders,
      active: sources.active,
      closing: sources.closing,
      redraw: sources.redraw,
      notify,
      logger
    });
  }
}
export {
  FolderActionsFactory
};
