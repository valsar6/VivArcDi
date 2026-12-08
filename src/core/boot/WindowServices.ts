import { PersistentStorage } from '../browser/PersistentStorage.js';
import type { StorageHost } from '../browser/PersistentStorage.js';
import type { SavingStorage } from '../browser/SavingStorage.js';
import type { VersionedStorage } from '../browser/StoredFormat.js';
import { Notices, NOTICE_MS } from '../dom/Notices.js';
import type { SelectorCatalog } from '../dom/SelectorCatalog.js';
import { Toast } from '../dom/Toast.js';
import type { Logger } from '../support/Logger.js';
import type { ActiveWorkspace } from '../workspaces/ActiveWorkspace.js';
import { GuardedStorage } from './GuardedStorage.js';
import { NoticedStorage } from './NoticedStorage.js';
import { ShapeGuards } from './ShapeGuards.js';
import type { ModuleSettings } from './ModuleSettings.js';
import type { BuildInfo } from './types.js';

export interface StartServices {
  settings: ModuleSettings;
  selectors: SelectorCatalog;
  build: BuildInfo;
  storage: VersionedStorage;
  syncAreaStorage: VersionedStorage;
  notices: Notices;
  shape: ShapeGuards;
  activeWorkspace: ActiveWorkspace;
}

export interface WindowStorages {
  /** The persistent storage of this computer. */
  storage: SavingStorage;
  /** The storage over `chrome.storage.sync`. */
  syncAreaStorage: SavingStorage;
}

export class WindowServices {
  /**
   * @param document The browser window document.
   * @param chromeApi The global `chrome` object, if any.
   * @param logger Logger for failures.
   * @returns The two storages of a window, read.
   */
  public static async openStorages(document: Document, chromeApi: StorageHost | undefined, logger: Logger): Promise<WindowStorages> {
    return {
      storage: await PersistentStorage.open(document, chromeApi, logger),
      syncAreaStorage: await PersistentStorage.openSync(chromeApi, logger),
    };
  }

  /**
   * @param given The storages the application was given, if any.
   * @param logger Logger for failures.
   * @returns Both storages; one that was not given keeps its values in memory.
   */
  public static storagesOf(
    given: { [K in keyof WindowStorages]: WindowStorages[K] | undefined },
    logger: Logger,
  ): WindowStorages {
    const inMemory = (): SavingStorage => new PersistentStorage(new Map(), null, undefined, logger);
    return { storage: given.storage ?? inMemory(), syncAreaStorage: given.syncAreaStorage ?? inMemory() };
  }

  /**
   * Builds the services every module of a window shares: the one toast under the browser element
   * and the storages that tell the user when they cannot save. Announces a storage that works in
   * memory only.
   *
   * @param document The browser window document.
   * @param selectors Selectors for the running Vivaldi.
   * @param storages The storages that do the work.
   * @param logger The window logger; the storages log under its own child.
   * @returns The notices, the storages and the shape board given to modules.
   */
  public static open(
    document: Document,
    selectors: SelectorCatalog,
    storages: WindowStorages,
    logger: Logger,
  ): Pick<StartServices, 'storage' | 'syncAreaStorage' | 'notices' | 'shape'> {
    const parent = document.querySelector(selectors.get('browser')) ?? document.body;
    const notices = new Notices(new Toast({ document, parent, durationMs: NOTICE_MS }));
    const storageLogger = logger.child('storage');
    const guard = (storage: SavingStorage): VersionedStorage => {
      const noticed = new NoticedStorage(storage, notices);
      noticed.announce();
      return new GuardedStorage(noticed, notices, storageLogger);
    };
    return { storage: guard(storages.storage), syncAreaStorage: guard(storages.syncAreaStorage), notices, shape: new ShapeGuards(logger.child('shape')) };
  }
}
