import type { PayloadSource } from '../../core/boot/ResourceLoader.js';
import { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import { BrowserBookmarks } from '../../core/browser/bookmarks/BrowserBookmarks.js';
import type { ChromeApi } from '../../core/browser/BrowserTabs.js';
import { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { SpaceList } from '../../modules/workspacesync/SpaceList.js';
import type { SettingsServices } from '../SettingsServices.js';
import { ArcImport } from './ArcImport.js';
import { ArcOptionsSource } from './ArcOptions.js';
import type { ArcOptions } from './ArcOptions.js';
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
    return new ArcImport({ writer, options: new ArcOptionsSource(payload, services.choices, logger), requests, pause: () => wait(0), logger });
  }
}
