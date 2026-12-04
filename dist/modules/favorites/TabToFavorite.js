import { TabDragPill } from "../../shared/dragdrop/TabDragPill.js";
import { TabDragRelease } from "../../shared/dragdrop/TabDragRelease.js";
class TabToFavorite {
  #release;
  #zone;
  #drop;
  #tabs;
  #logger;
  #tabId = null;
  #target = null;
  #adds = false;
  /**
   * Lets a tab of Vivaldi's list be released over the Favorites grid to become a Favorite. It
   * shows the gap under the pointer and the pill of the tab while it is dragged, and once the
   * dragged tab is read it asks `FavoriteDrop.willAdd` to mark the gap `add`, so the preview shows
   * the tile the drop will leave. The release comes either as a mouse event or as an HTML5 drop,
   * which `TabDragRelease` handles once for each press.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor({ document, wrapperSelector, zone, drop, tabs, pill, logger }) {
    this.#zone = zone;
    this.#drop = drop;
    this.#tabs = tabs;
    this.#logger = logger;
    const pillHooks = new TabDragPill({ document, wrapperSelector, tabs, pill, logger }).hooks();
    this.#release = new TabDragRelease({
      document,
      wrapperSelector,
      place: {
        at: (x, y) => zone.at(x, y),
        mark: (target) => this.#mark(target),
        clear: () => this.#clear(),
        release: (tabId, target) => void drop.add(tabId, target.beforeId)
      },
      onDrag: (tabId, x, y) => {
        this.#read(tabId);
        pillHooks.onDrag(tabId, x, y);
      },
      onEnd: () => {
        this.#forget();
        pillHooks.onEnd();
      }
    });
  }
  /**
   * Starts following the mouse and the drag events.
   */
  start() {
    this.#release.start();
  }
  /**
   * Stops following the mouse and the drag events, and removes the gap.
   */
  stop() {
    this.#release.stop();
  }
  #mark(target) {
    this.#target = target;
    this.#zone.mark(target, this.#adds ? "add" : null);
  }
  #clear() {
    this.#forget();
    this.#zone.clear();
  }
  #forget() {
    this.#target = null;
    this.#tabId = null;
    this.#adds = false;
  }
  #read(tabId) {
    if (tabId === this.#tabId) {
      return;
    }
    this.#tabId = tabId;
    this.#adds = false;
    this.#tabs.get(tabId).then((tab) => this.#drop.willAdd(tab)).then((adds) => this.#answered(tabId, adds)).catch((error) => this.#logger.warn("could not read the dragged tab for the preview", error));
  }
  #answered(tabId, adds) {
    if (tabId !== this.#tabId) {
      return;
    }
    this.#adds = adds;
    this.#zone.mark(this.#target, adds ? "add" : null);
  }
}
export {
  TabToFavorite
};
