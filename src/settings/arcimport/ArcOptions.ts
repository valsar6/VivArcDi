import type { OptionSchema } from '../../core/boot/options/OptionSchema.js';
import type { PayloadSource } from '../../core/boot/ResourceLoader.js';
import type { Config } from '../../core/boot/types.js';
import { BookmarkFolderFinder } from '../../core/browser/bookmarks/BookmarkFolderFinder.js';
import type { Logger } from '../../core/support/Logger.js';
import { FAVORITES_GRID_OPTIONS } from '../../modules/favorites/FavoritesGridOptions.js';
import { BOOKMARK_FOLDERS_OPTIONS } from '../../modules/folders/BookmarkFoldersOptions.js';
import { WorkspaceRoots } from '../../modules/folders/tree/WorkspaceRoots.js';
import { WORKSPACE_SYNC_OPTIONS } from '../../modules/workspacesync/WorkspaceSyncOptions.js';
import type { SettingsChoices } from '../SettingsChoices.js';
import type { PlanOptions } from './ArcPlan.js';

const SYNC_MODULE = 'workspace-sync';

/** What the import follows of the options of the modules that show it. */
export interface ArcOptions extends PlanOptions {
  readonly maxTiles: number;
  /** The folder of the workspace sync, or null when the sync is off. */
  readonly syncFolder: string | null;
}

export class ArcOptionsSource {
  readonly #payload: Pick<PayloadSource, 'json'>;
  readonly #choices: Pick<SettingsChoices, 'read'>;
  readonly #logger: Logger;

  /**
   * @param payload Loads `config.json`.
   * @param choices The switches of the settings page, which win over `config.json`.
   * @param logger Receives a warning for each refused option.
   */
  constructor(payload: Pick<PayloadSource, 'json'>, choices: Pick<SettingsChoices, 'read'>, logger: Logger) {
    this.#payload = payload;
    this.#choices = choices;
    this.#logger = logger;
  }

  /**
   * @returns The options as the modules read them.
   * @throws {Error} When `config.json` cannot be loaded.
   */
  public async read(): Promise<ArcOptions> {
    const [{ modules }, choices] = await Promise.all([this.#payload.json<Config>('config.json'), this.#choices.read()]);
    const check = <T extends object>(id: string, schema: OptionSchema<T>): T => schema.check(modules[id] ?? {}, this.#logger) ?? schema.defaults;
    const favorites = check('favorites-grid', FAVORITES_GRID_OPTIONS);
    const folders = check('bookmark-folders', BOOKMARK_FOLDERS_OPTIONS);
    const syncOn = choices.modules[SYNC_MODULE] ?? modules[SYNC_MODULE]?.enabled === true;
    return {
      favoritesFolder: BookmarkFolderFinder.parsePath(favorites.folder),
      maxTiles: favorites.maxTiles,
      roots: new WorkspaceRoots(folders),
      maxDepth: folders.maxDepth,
      syncFolder: syncOn ? check(SYNC_MODULE, WORKSPACE_SYNC_OPTIONS).folder : null,
    };
  }
}
