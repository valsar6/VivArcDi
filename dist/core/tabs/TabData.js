const OWN_KEY = "vivarcdi";
const STACK_KEY = "group";
class TabData {
  /**
   * Reads the workspace a tab belongs to from Vivaldi's `vivExtData`.
   *
   * @param tab A tab.
   * @returns The workspace id, or null for a tab outside any workspace.
   */
  static of(tab) {
    const id = TabData.#parse(tab.vivExtData)["workspaceId"];
    return typeof id === "number" || typeof id === "string" ? String(id) : null;
  }
  /**
   * Reads the tab stack a tab belongs to from Vivaldi's `vivExtData`. The key is still to be
   * confirmed on Vivaldi 8.2, so it is read here and nowhere else.
   *
   * @param tab A tab.
   * @returns The stack id, or null for a tab outside any stack.
   */
  static stackOf(tab) {
    const id = TabData.extDataOf(tab)[STACK_KEY];
    return typeof id === "string" && id !== "" || typeof id === "number" ? String(id) : null;
  }
  /**
   * A tab outside any workspace, like a Favorite pinned in every workspace, is shared by all.
   *
   * @param candidate The tab that may be reused.
   * @param newTab The tab the user just opened.
   * @returns Whether the candidate is visible in the new tab's workspace.
   */
  static shares(candidate, newTab) {
    return TabData.visibleIn(candidate, TabData.of(newTab));
  }
  /**
   * @param tab The tab to look at.
   * @param workspace The workspace looked at; null when the user is in none.
   * @returns Whether the tab is visible there: it is outside any workspace or in that one.
   */
  static visibleIn(tab, workspace) {
    const own = TabData.of(tab);
    return own === null || own === workspace;
  }
  /**
   * Adds a workspace to a tab's `vivExtData`, keeping every other field Vivaldi stored there.
   *
   * @param data The current `vivExtData` text, if any.
   * @param workspace The workspace id to write.
   * @returns The new `vivExtData` text.
   */
  static withWorkspace(data, workspace) {
    return JSON.stringify({ ...TabData.#parse(data), workspaceId: TabData.rawWorkspace(workspace) });
  }
  /**
   * @param workspace A workspace id as returned by `of`.
   * @returns The value Vivaldi stores in `vivExtData`: a number when the id is numeric.
   */
  static rawWorkspace(workspace) {
    return Number.isNaN(Number(workspace)) ? workspace : Number(workspace);
  }
  /**
   * @param tab A tab.
   * @returns Its `vivExtData` text, if Vivaldi gave one.
   */
  static dataOf(tab) {
    return tab.vivExtData;
  }
  /**
   * @param tab A tab.
   * @returns Its whole `vivExtData`, parsed; empty when missing or malformed.
   */
  static extDataOf(tab) {
    return TabData.#parse(tab.vivExtData);
  }
  /**
   * @param tab A tab.
   * @returns What VivArcDi stored on the tab under its own key.
   */
  static ownOf(tab) {
    const own = TabData.extDataOf(tab)[OWN_KEY];
    if (typeof own !== "object" || own === null) {
      return {};
    }
    const { favoriteId, bookmarkId, pinnedUrl, lastActive } = own;
    return {
      ...typeof favoriteId === "string" ? { favoriteId } : {},
      ...typeof bookmarkId === "string" ? { bookmarkId } : {},
      ...typeof pinnedUrl === "string" ? { pinnedUrl } : {},
      ...typeof lastActive === "number" && Number.isFinite(lastActive) ? { lastActive } : {}
    };
  }
  /**
   * Builds a new `vivExtData` that changes only VivArcDi's own key, keeping Vivaldi's keys as they are.
   *
   * @param tab The tab as just read.
   * @param changes Values to set; `undefined` removes a value. When none is left the key is written as null, which
   *   removes it: Vivaldi merges the keys it is given and keeps the ones left out.
   * @param extra Other top-level keys to set, such as `workspaceId`.
   * @returns The `vivExtData` text to write.
   */
  static withOwn(tab, changes, extra = {}) {
    const data = TabData.extDataOf(tab);
    const stored = OWN_KEY in data;
    delete data[OWN_KEY];
    const own = { ...TabData.ownOf(tab) };
    for (const [key, value] of Object.entries(changes)) {
      if (value === void 0) {
        delete own[key];
      } else {
        own[key] = value;
      }
    }
    const written = Object.keys(own).length > 0 ? { [OWN_KEY]: own } : stored ? { [OWN_KEY]: null } : {};
    return JSON.stringify({ ...data, ...extra, ...written });
  }
  /**
   * Builds a new `vivExtData` with one of Vivaldi's own keys set, keeping all the others.
   *
   * @param tab The tab as just read.
   * @param key The key to set, such as `tiling`.
   * @param value Its value.
   * @returns The `vivExtData` text to write.
   */
  static with(tab, key, value) {
    return JSON.stringify({ ...TabData.extDataOf(tab), [key]: value });
  }
  static #parse(data) {
    try {
      const parsed = JSON.parse(data ?? "{}");
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
}
export {
  TabData
};
