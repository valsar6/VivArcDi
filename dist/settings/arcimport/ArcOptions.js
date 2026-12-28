import { BookmarkFolderFinder } from "../../core/browser/bookmarks/BookmarkFolderFinder.js";
import { FAVORITES_GRID_OPTIONS } from "../../modules/favorites/FavoritesGridOptions.js";
import { BOOKMARK_FOLDERS_OPTIONS } from "../../modules/folders/BookmarkFoldersOptions.js";
import { WorkspaceRoots } from "../../modules/folders/tree/WorkspaceRoots.js";
import { WORKSPACE_SYNC_OPTIONS } from "../../modules/workspacesync/WorkspaceSyncOptions.js";
const SYNC_MODULE = "workspace-sync";
class ArcOptionsSource {
  #payload;
  #choices;
  #logger;
  /**
   * @param payload Loads `config.json`.
   * @param choices The switches of the settings page, which win over `config.json`.
   * @param logger Receives a warning for each refused option.
   */
  constructor(payload, choices, logger) {
    this.#payload = payload;
    this.#choices = choices;
    this.#logger = logger;
  }
  /**
   * @returns The options as the modules read them.
   * @throws {Error} When `config.json` cannot be loaded.
   */
  async read() {
    const [{ modules }, choices] = await Promise.all([this.#payload.json("config.json"), this.#choices.read()]);
    const check = (id, schema) => schema.check(modules[id] ?? {}, this.#logger) ?? schema.defaults;
    const favorites = check("favorites-grid", FAVORITES_GRID_OPTIONS);
    const folders = check("bookmark-folders", BOOKMARK_FOLDERS_OPTIONS);
    const syncOn = choices.modules[SYNC_MODULE] ?? modules[SYNC_MODULE]?.enabled === true;
    return {
      favoritesFolder: BookmarkFolderFinder.parsePath(favorites.folder),
      maxTiles: favorites.maxTiles,
      roots: new WorkspaceRoots(folders),
      maxDepth: folders.maxDepth,
      syncFolder: syncOn ? check(SYNC_MODULE, WORKSPACE_SYNC_OPTIONS).folder : null
    };
  }
}
export {
  ArcOptionsSource
};
