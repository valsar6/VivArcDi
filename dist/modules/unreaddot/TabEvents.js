const CHANGES_THAT_MATTER = ["title", "status", "discarded", "pinned", "vivExtData"];
class TabEvents {
  #tabs;
  #logger;
  #onChange;
  #unsubscribe = [];
  /**
   * Follows the tab events that can change the unread tiles.
   *
   * @param tabs Tabs API.
   * @param logger Reports an event that is missing.
   * @param onChange Called after every event that can change what is unread.
   */
  constructor(tabs, logger, onChange) {
    this.#tabs = tabs;
    this.#logger = logger;
    this.#onChange = onChange;
  }
  /**
   * Subscribes to the events. A missing event is warned once and the others stay subscribed.
   */
  start() {
    const subscriptions = [
      () => this.#tabs.onUpdated((_id, change) => this.#updated(change)),
      () => this.#tabs.onActivated(() => this.#onChange()),
      () => this.#tabs.onRemoved(() => this.#onChange()),
      () => this.#tabs.onCreated(() => this.#onChange())
    ];
    let missing = false;
    for (const subscribe of subscriptions) {
      try {
        this.#unsubscribe.push(subscribe());
      } catch {
        missing = true;
      }
    }
    if (missing) {
      this.#logger.warn("A tab event is missing: dots may lag behind the tabs");
    }
  }
  /**
   * Removes every listener.
   */
  stop() {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
  }
  #updated(change) {
    if (CHANGES_THAT_MATTER.some((key) => key in change)) {
      this.#onChange();
    }
  }
}
export {
  TabEvents
};
