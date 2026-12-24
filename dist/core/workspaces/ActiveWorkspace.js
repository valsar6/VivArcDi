import { InspectionTarget } from "../tabs/InspectionTarget.js";
import { TabData } from "../tabs/TabData.js";
class ActiveWorkspace {
  #tabs;
  #logger;
  #listed;
  #current = null;
  #generation = 0;
  #holds = 0;
  #listeners = /* @__PURE__ */ new Set();
  #unsubscribe = [];
  #warnedUnlisted = false;
  #source = null;
  /**
   * Follows the workspace of the window and reports it when it changes.
   *
   * @param tabs Tabs API.
   * @param logger Logger for failures.
   * @param listed Says whether Vivaldi lists a workspace id; an id it does not list keeps the last
   * workspace. Every id is accepted when the list cannot be read.
   */
  constructor(tabs, logger, listed = () => true) {
    this.#tabs = tabs;
    this.#logger = logger;
    this.#listed = listed;
  }
  /**
   * Gives the source of the workspace Vivaldi shows. Call before `start`.
   *
   * @param source Reads and follows it.
   */
  attach(source) {
    this.#source = source;
  }
  /**
   * @returns The workspace to show, or null outside any workspace.
   */
  get current() {
    return this.#current;
  }
  /**
   * Follows a change of the workspace.
   *
   * @param listener Called with the new workspace id, or null outside any workspace.
   * @returns A function that removes the listener.
   */
  onChange(listener) {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }
  /**
   * Reads the workspace now, without reporting it, and starts following the tabs and the source.
   * Does nothing when it already follows them. Throws when a tab event is missing.
   */
  async start() {
    if (this.#unsubscribe.length > 0) {
      return;
    }
    this.#unsubscribe = [
      this.#tabs.onActivated(() => void this.refresh()),
      this.#tabs.onUpdated((_id, change) => {
        if ("vivExtData" in change) {
          void this.refresh();
        }
      }),
      this.#tabs.onRemoved(() => void this.refresh()),
      ...this.#source === null ? [] : [this.#source.follow(() => void this.refresh())]
    ];
    const workspace = await this.#read();
    if (workspace !== void 0) {
      this.#current = workspace;
    }
  }
  /**
   * Stops following the tabs and the source.
   */
  stop() {
    this.#generation += 1;
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
  }
  /**
   * Stops following the tabs while a gesture closes them, so the activation Vivaldi performs on
   * its own after a removal does not move the shown workspace. Reads that land from now on are
   * dropped until the matching `release`.
   */
  hold() {
    this.#holds += 1;
    this.#generation += 1;
  }
  /**
   * Follows the tabs again after a `hold`, so a later activation changes the workspace as usual.
   */
  release() {
    this.#holds = Math.max(0, this.#holds - 1);
  }
  /**
   * Reads the workspace and reports a change. Does nothing while held.
   */
  async refresh() {
    if (this.#holds > 0) {
      return;
    }
    const generation = ++this.#generation;
    const workspace = await this.#read();
    if (generation === this.#generation && workspace !== void 0 && workspace !== this.#current) {
      this.#current = workspace;
      this.#listeners.forEach((listener) => listener(workspace));
    }
  }
  async #read() {
    try {
      const [active] = await this.#tabs.query({ active: true, currentWindow: true });
      if (active !== void 0 && InspectionTarget.is(active.url ?? active.pendingUrl)) {
        return void 0;
      }
      const shown = this.#source?.read();
      return this.#shows(shown) ? shown : this.#ofTab(active);
    } catch (error) {
      this.#logger.warn("could not read the active workspace", error);
      return void 0;
    }
  }
  #shows(reading) {
    return reading === null || reading !== void 0 && this.#listed(reading);
  }
  #ofTab(tab) {
    if (tab === void 0) {
      return void 0;
    }
    const workspace = TabData.of(tab);
    if (workspace !== null && !this.#listed(workspace)) {
      this.#warnUnlisted(workspace);
      return void 0;
    }
    return workspace;
  }
  #warnUnlisted(workspaceId) {
    if (!this.#warnedUnlisted) {
      this.#warnedUnlisted = true;
      this.#logger.warn("the active tab names a workspace Vivaldi does not list", `${workspaceId}: keeping the last one`);
    }
  }
}
export {
  ActiveWorkspace
};
