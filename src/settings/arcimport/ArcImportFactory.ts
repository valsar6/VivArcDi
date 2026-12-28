import type { PayloadSource } from '../../core/boot/ResourceLoader.js';
import { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import { BrowserBookmarks } from '../../core/browser/bookmarks/BrowserBookmarks.js';
import type { ChromeApi } from '../../core/browser/BrowserTabs.js';
import { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { SyncStore } from '../../modules/workspacesync/SyncStore.js';
import { WorkspaceSettings } from '../../modules/workspacesync/WorkspaceSettings.js';
import { SpaceColorStore } from '../../shared/look/SpaceColorStore.js';
import { SpaceList } from '../../modules/workspacesync/SpaceList.js';
import type { SettingsServices } from '../SettingsServices.js';
import { ArcImport } from './ArcImport.js';
import { ArcOptionsSource } from './ArcOptions.js';
import type { ArcOptions } from './ArcOptions.js';
import { SpaceColorRequests } from './SpaceColorRequests.js';
import { SpaceRequests } from './SpaceRequests.js';

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

export class ArcImportFactory {
  /**
   * Builds the import over the APIs of the settings page.
   *
   * @param chrome The page's `chrome`.
   * @param payload Loads `config.json`.
   * @param services What the sections of the page share.
   * @returns The import, or null when the page cannot write bookmarks.
   */
  public static create(chrome: ChromeApi, payload: PayloadSource, services: SettingsServices): ArcImport | null {
    const logger = services.logger.child('arc-import');
    const writer = new BookmarkWriter(chrome);
    if (!writer.available) {
      logger.warn('the settings page cannot write bookmarks: the import from Arc is not available');
      return null;
    }
    const names = new WorkspaceNames(services.prefs, () => undefined, logger);
    const requests = ({ syncFolder }: ArcOptions): SpaceRequests =>
      new SpaceRequests({
        names,
        list: syncFolder === null ? null : new SpaceList(new BrowserBookmarks(chrome), writer, syncFolder),
        wait,
        newId: () => crypto.randomUUID(),
      });
    const colors = ({ syncFolder }: ArcOptions): SpaceColorRequests =>
      new SpaceColorRequests({
        names,
        settings: syncFolder === null ? null : new WorkspaceSettings(new SyncStore(new BrowserBookmarks(chrome), writer, syncFolder), logger),
        chosen: () => SpaceColorStore.saved(services.storage),
      });
    return new ArcImport({ writer, options: new ArcOptionsSource(payload, services.choices, logger), requests, colors, pause: () => wait(0), logger });
  }
}
