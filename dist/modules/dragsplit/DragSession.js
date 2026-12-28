import { SplitState } from "./SplitState.js";
class DragSession {
  #page;
  #deps;
  #ended = false;
  /**
   * One drag of a link or tile: puts the overlay over the page at once, reads the tabs once to know where the
   * page may be dropped, and claims the release when an edge is shown.
   *
   * @param page The dragged link or tile.
   * @param dependencies What it collaborates with.
   */
  constructor(page, dependencies) {
    this.#page = page;
    this.#deps = dependencies;
  }
  /**
   * Puts the overlay over the page and starts reading the tabs. No edge is shown until the read ends.
   *
   * @param point Where the pointer is.
   */
  start(point) {
    this.#deps.overlay.start();
    this.#deps.overlay.move(point);
    void this.#read();
  }
  /**
   * @param point Where the pointer is now.
   */
  move(point) {
    this.#deps.overlay.move(point);
  }
  /**
   * Claims the release when an edge is shown and starts the drop; otherwise leaves the release to its source.
   *
   * @param event The cancelable release event.
   */
  release(event) {
    const edge = this.#deps.overlay.edge();
    if (edge === null) {
      return;
    }
    event.preventDefault();
    void this.#deps.drop.run(this.#page, edge);
  }
  /**
   * Removes the overlay; a read still running changes nothing after this. Safe to call more than once.
   */
  end() {
    this.#ended = true;
    this.#deps.overlay.end();
  }
  async #read() {
    try {
      const snapshot = await this.#deps.state.read(this.#page);
      if (!this.#ended) {
        this.#deps.overlay.arm(SplitState.allowed(snapshot), SplitState.pagesOn(snapshot));
      }
    } catch (error) {
      this.#deps.logger.warn("could not read the tabs: no drop area for this drag", error);
    }
  }
}
export {
  DragSession
};
