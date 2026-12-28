import { TilingGroups } from "../../shared/tabs/TilingGroup.js";
const MAX_PAGES = 4;
const ALL_EDGES = ["left", "right", "top", "bottom"];
const EDGES_OF_LAYOUT = {
  row: ["left", "right"],
  column: ["top", "bottom"]
};
class SplitState {
  #deps;
  /**
   * Reads what a drop depends on: the page on screen, its split and the tab of the dragged item.
   *
   * @param dependencies Where the tabs, the window data and the tab of a page come from.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * @param snapshot A read of the window.
   * @returns The edges where the dragged page may be dropped; empty when no drop is allowed.
   */
  static allowed(snapshot) {
    const { active, group, dragged } = snapshot;
    if (active?.id === void 0 || dragged?.id === active.id) {
      return [];
    }
    return group === null ? ALL_EDGES : SplitState.#edgesOf(group, dragged);
  }
  /**
   * @param snapshot A read of the window.
   * @returns The number of pages on screen.
   */
  static pagesOn(snapshot) {
    return snapshot.group?.tabs.length ?? 1;
  }
  /**
   * @param page The dragged link or tile.
   * @returns The state of the window now.
   */
  async read(page) {
    const [tabs, windowData] = await Promise.all([this.#deps.tabs.query({ currentWindow: true }), this.#deps.runtime.currentWindowData()]);
    const active = tabs.find((tab) => tab.active);
    const dragged = await this.#deps.saved.find(page);
    return {
      active,
      tabs,
      windowData,
      group: active === void 0 ? null : TilingGroups.of(active, tabs, windowData),
      dragged,
      draggedGroup: dragged === void 0 ? null : TilingGroups.of(dragged, tabs, windowData)
    };
  }
  static #edgesOf(group, dragged) {
    const inside = dragged?.id !== void 0 && group.tabs.includes(dragged.id);
    return group.tabs.length >= MAX_PAGES || inside || !group.plain ? [] : EDGES_OF_LAYOUT[group.layout];
  }
}
export {
  SplitState
};
