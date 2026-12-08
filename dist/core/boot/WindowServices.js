import { PersistentStorage } from "../browser/PersistentStorage.js";
import { Notices, NOTICE_MS } from "../dom/Notices.js";
import { Toast } from "../dom/Toast.js";
import { GuardedStorage } from "./GuardedStorage.js";
import { NoticedStorage } from "./NoticedStorage.js";
import { ShapeGuards } from "./ShapeGuards.js";
class WindowServices {
  /**
   * @param document The browser window document.
   * @param chromeApi The global `chrome` object, if any.
   * @param logger Logger for failures.
   * @returns The two storages of a window, read.
   */
  static async openStorages(document, chromeApi, logger) {
    return {
      storage: await PersistentStorage.open(document, chromeApi, logger),
      syncAreaStorage: await PersistentStorage.openSync(chromeApi, logger)
    };
  }
  /**
   * @param given The storages the application was given, if any.
   * @param logger Logger for failures.
   * @returns Both storages; one that was not given keeps its values in memory.
   */
  static storagesOf(given, logger) {
    const inMemory = () => new PersistentStorage(/* @__PURE__ */ new Map(), null, void 0, logger);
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
  static open(document, selectors, storages, logger) {
    const parent = document.querySelector(selectors.get("browser")) ?? document.body;
    const notices = new Notices(new Toast({ document, parent, durationMs: NOTICE_MS }));
    const storageLogger = logger.child("storage");
    const guard = (storage) => {
      const noticed = new NoticedStorage(storage, notices);
      noticed.announce();
      return new GuardedStorage(noticed, notices, storageLogger);
    };
    return { storage: guard(storages.storage), syncAreaStorage: guard(storages.syncAreaStorage), notices, shape: new ShapeGuards(logger.child("shape")) };
  }
}
export {
  WindowServices
};
