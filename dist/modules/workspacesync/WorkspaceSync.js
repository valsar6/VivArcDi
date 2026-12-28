import { ElementGestures } from "../../shared/spaces/ElementGestures.js";
import { Module } from "../../core/boot/Module.js";
import { WORKSPACE_SYNC_OPTIONS } from "./WorkspaceSyncOptions.js";
import { SerialTask } from "../../core/support/SerialTask.js";
import { LinkLabels } from "../../core/browser/LinkLabels.js";
import { Toast } from "../../core/dom/Toast.js";
import { WorkspaceNames } from "../../core/workspaces/WorkspaceNames.js";
import { WorkspaceTabs } from "../../core/workspaces/WorkspaceTabs.js";
import { SpaceColorStore } from "../../shared/look/SpaceColorStore.js";
import { ColorSync } from "./ColorSync.js";
import { Debounce } from "./Debounce.js";
import { LabelSync } from "./LabelSync.js";
import { LocalPinned } from "./LocalPinned.js";
import { ReactEditorOpener } from "../../shared/spaces/EditorOpener.js";
import { MenuWarnings } from "../../shared/spaces/MenuWarnings.js";
import { MissingSpaces } from "./MissingSpaces.js";
import { PinnedApplier } from "./PinnedApplier.js";
import { Poll } from "../../shared/spaces/Poll.js";
import { QuietMoment } from "../../shared/spaces/QuietMoment.js";
import { ReactInternals } from "../../shared/spaces/ReactInternals.js";
import { registerReactProbe } from "../../shared/spaces/ReactProbe.js";
import { SpaceBase } from "./SpaceBase.js";
import { SpaceIds } from "./SpaceIds.js";
import { SpaceList } from "./SpaceList.js";
import { SpaceSync } from "./SpaceSync.js";
import { QUIET_RETRY_MS } from "./RetrySchedule.js";
import { SyncBase } from "./SyncBase.js";
import { SyncPass } from "./SyncPass.js";
import { SyncStore } from "./SyncStore.js";
import { WindowOwner } from "./WindowOwner.js";
import { WorkspaceSettings } from "./WorkspaceSettings.js";
import { BookmarkFolderFinder } from "../../core/browser/bookmarks/BookmarkFolderFinder.js";
import { WorkspaceCreator } from "../../shared/spaces/WorkspaceCreator.js";
import { WorkspaceMenu } from "../../shared/spaces/WorkspaceMenu.js";
import { DisabledRenamer, WorkspaceRenamer } from "./WorkspaceRenamer.js";
const SYNC_DELAY_MS = 500;
const TOAST_MS = 8e3;
class WorkspaceSync extends Module {
  static id = "workspace-sync";
  static options = WORKSPACE_SYNC_OPTIONS;
  #unsubscribe = [];
  #trigger = null;
  #names = null;
  #toast = null;
  #retry = null;
  #carriers = [];
  /**
   * Keeps the pinned tabs of each workspace the same on every computer of the same Vivaldi
   * account. They are mirrored in a bookmark folder, which Vivaldi Sync carries, and merged with
   * the tabs after every change. Only one window of the browser does the merging. Without
   * `chrome.tabs`, `chrome.windows`, bookmarks or preferences the module stays off.
   *
   * @param context What the module may use.
   */
  async start(context) {
    const { tabs, windows, bookmarks, bookmarkWriter, prefs, logger } = context;
    if (!tabs.available || !windows.available || !bookmarks.available || !bookmarkWriter.available || !prefs.available) {
      logger.warn("tabs, windows, bookmarks or preferences are missing: pinned tabs are not synced");
      return;
    }
    registerReactProbe(context);
    const names = new WorkspaceNames(prefs, () => this.#trigger?.request(), logger);
    this.#names = names;
    await names.start();
    const pass = this.#pass(context, names);
    const carriers = this.#carriers = [WorkspaceSync.#labelSyncOf(context, names), WorkspaceSync.#colorSyncOf(context, names)];
    carriers.forEach((carrier) => carrier.start());
    const task = new SerialTask(async () => {
      await pass.run();
      for (const carrier of carriers) {
        await carrier.apply();
      }
    }, (error) => logger.error("workspace sync failed", error));
    const trigger = new Debounce(() => task.request(), SYNC_DELAY_MS);
    this.#trigger = trigger;
    this.#retry = new Debounce(() => trigger.request(), QUIET_RETRY_MS);
    this.#subscribe(context, trigger);
    trigger.request();
  }
  /**
   * Removes every listener and the message.
   */
  stop() {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
    this.#trigger?.cancel();
    this.#retry?.cancel();
    this.#carriers.forEach((carrier) => carrier.stop());
    this.#carriers = [];
    this.#names?.stop();
    this.#toast?.remove();
    this.#trigger = null;
    this.#retry = null;
    this.#names = null;
    this.#toast = null;
  }
  #pass(context, names) {
    const { tabs, windows, bookmarks, bookmarkWriter, storage, logger, document, selectors } = context;
    const folder = context.options.folder;
    const syncStore = new SyncStore(bookmarks, bookmarkWriter, folder);
    const syncBase = new SyncBase(storage);
    const local = new LocalPinned(tabs, names, logger);
    this.#toast = new Toast({ document, parent: document.querySelector(selectors.get("browser")) ?? document.body, durationMs: TOAST_MS });
    const toast = this.#toast;
    const menuParts = this.#menuParts(context, names);
    return new SyncPass({
      owner: new WindowOwner(windows),
      names,
      store: syncStore,
      base: syncBase,
      local,
      applier: new PinnedApplier(tabs, new WorkspaceTabs(tabs, logger), local, names),
      spaces: new SpaceSync({
        names,
        ids: new SpaceIds(storage),
        list: new SpaceList(bookmarks, bookmarkWriter, folder),
        base: new SpaceBase(storage),
        pinnedBase: syncBase,
        store: syncStore,
        creator: new WorkspaceCreator(menuParts),
        renamer: WorkspaceSync.#renamerOf(context.options.renameFromOtherComputers, menuParts),
        missing: new MissingSpaces(storage, (text) => toast.show(text)),
        retry: (delayMs) => this.#retry?.request(delayMs),
        logger
      }),
      logger
    });
  }
  static #labelSyncOf({ bookmarks, bookmarkWriter, tabs, storage, modules, logger, options }, names) {
    const path = (module, option) => {
      const value = modules[module]?.[option];
      return typeof value === "string" ? BookmarkFolderFinder.parsePath(value) : [];
    };
    return new LabelSync({
      labels: LinkLabels.of(storage, logger),
      settings: new WorkspaceSettings(new SyncStore(bookmarks, bookmarkWriter, options.folder), logger),
      bookmarks,
      tabs,
      names,
      folders: { base: path("bookmark-folders", "workspacesBase"), favorites: path("favorites-grid", "folder") },
      logger
    });
  }
  static #colorSyncOf({ bookmarks, bookmarkWriter, storage, logger, options }, names) {
    const settings = new WorkspaceSettings(new SyncStore(bookmarks, bookmarkWriter, options.folder), logger);
    return new ColorSync({ colors: SpaceColorStore.of(storage, logger), settings, names, logger });
  }
  #menuParts({ document, selectors, shape, logger }, names) {
    const view = document.defaultView;
    if (view === null) {
      throw new Error("the document has no window");
    }
    const gestures = new ElementGestures(view);
    const poll = new Poll();
    const warnings = new MenuWarnings(logger);
    const menu = new WorkspaceMenu(document, selectors, { gestures, poll, editor: new ReactEditorOpener(document, selectors, poll, new ReactInternals(shape)), warnings });
    return { menu, quiet: new QuietMoment(document), names, poll, warnings };
  }
  static #renamerOf(renames, parts) {
    return renames ? new WorkspaceRenamer(parts) : new DisabledRenamer();
  }
  #subscribe({ tabs, bookmarks, logger }, trigger) {
    const request = () => trigger.request();
    try {
      this.#unsubscribe = [
        tabs.onCreated((tab) => tab.pinned && request()),
        tabs.onUpdated((_id, change, tab) => (change.pinned !== void 0 || tab.pinned && "vivExtData" in change) && request()),
        tabs.onRemoved(request),
        tabs.onMoved(request),
        bookmarks.onChange(request)
      ];
    } catch (error) {
      this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
      this.#unsubscribe = [];
      logger.warn("cannot follow tabs or bookmarks: pinned tabs are synced only when the workspaces change", error);
    }
  }
}
export {
  SYNC_DELAY_MS,
  WorkspaceSync
};
