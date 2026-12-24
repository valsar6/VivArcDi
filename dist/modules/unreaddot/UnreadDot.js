import { Module } from "../../core/boot/Module.js";
import { SerialTask } from "../../core/support/SerialTask.js";
import { DotMarks } from "./DotMarks.js";
import { TabEvents } from "./TabEvents.js";
import { TileRedraws } from "./TileRedraws.js";
import { UnreadTiles } from "./UnreadTiles.js";
const COUNTER_DETECTION_PREF = "vivaldi.tabs.counter_detection";
class UnreadDot extends Module {
  static id = "unread-dot";
  #running = null;
  #unread = UnreadTiles.none;
  /**
   * Starts the module: shows a dot on the Favorite and pinned tiles whose tab has a count in its
   * title. Without `chrome.tabs` it does nothing, so the native fallback grid keeps its own badge.
   *
   * @param context What the module may use.
   */
  start(context) {
    const { tabs, prefs, logger, document, selectors, activeWorkspace } = context;
    if (!tabs.available) {
      logger.warn("the unread dots need chrome.tabs, which is not available");
      return;
    }
    const marks = new DotMarks(document);
    const task = new SerialTask(
      () => this.#read(tabs, prefs, marks, () => activeWorkspace.current),
      (error) => logger.error("Could not read the tabs for the unread dots", error)
    );
    const request = () => task.request();
    const events = new TabEvents(tabs, logger, request);
    const root = document.querySelector(selectors.get("browser")) ?? document.body;
    const redraws = new TileRedraws(root, () => marks.apply(this.#unread));
    const stopPref = prefs.canFollow ? prefs.onChange(COUNTER_DETECTION_PREF, request) : () => void 0;
    const stopWorkspace = activeWorkspace.onChange(request);
    this.#running = { marks, events, redraws, task, stopPref, stopWorkspace };
    events.start();
    redraws.start();
    request();
  }
  /**
   * Removes every listener, the observer and every dot.
   */
  stop() {
    const running = this.#running;
    this.#running = null;
    this.#unread = UnreadTiles.none;
    running?.events.stop();
    running?.redraws.stop();
    running?.stopPref();
    running?.stopWorkspace();
    running?.marks.clear();
  }
  async #read(tabs, prefs, marks, shown) {
    const windowTabs = await tabs.query({ currentWindow: true });
    const detection = prefs.available ? await prefs.get(COUNTER_DETECTION_PREF) !== false : true;
    if (this.#running === null) {
      return;
    }
    this.#unread = UnreadTiles.of(windowTabs, detection, shown());
    marks.apply(this.#unread);
  }
}
export {
  COUNTER_DETECTION_PREF,
  UnreadDot
};
