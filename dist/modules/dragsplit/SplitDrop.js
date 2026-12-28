import { SPLIT_FAILED_TEXT } from "../../shared/linkmenu/SplitView.js";
import { SplitState } from "./SplitState.js";
const LAYOUT_OF = { left: "row", right: "row", top: "column", bottom: "column" };
const LEADING = ["left", "top"];
function idOf(tab) {
  if (tab?.id === void 0) {
    throw new Error("a tab of the drop has no id");
  }
  return tab.id;
}
class SplitDrop {
  #deps;
  /**
   * Carries out a drop of a link or tile on an edge of the page: the page joins the split on screen, or
   * makes one with the page that was on screen.
   *
   * @param dependencies What it reads and writes.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Does nothing when the edge is no longer allowed. A failure is logged, shown as an error notice, and what
   * the drop wrote is undone as far as it can be.
   *
   * @param page The dropped link or tile.
   * @param edge The edge it was dropped on.
   * @returns Resolves when the drop is done or has failed.
   */
  async run(page, edge) {
    const { logger, notices } = this.#deps;
    try {
      const before = await this.#deps.state.read(page);
      if (!SplitState.allowed(before).includes(edge)) {
        logger.debug("the edge is no longer allowed: nothing dropped");
        return;
      }
      await this.#drop(page, edge, before);
    } catch (error) {
      logger.warn("could not drop the page on the edge", error);
      notices.show(SPLIT_FAILED_TEXT, "error");
    }
  }
  async #drop(page, edge, before) {
    const activeId = idOf(before.active);
    const dragged = before.dragged ?? await this.#deps.saved.open(page);
    const draggedId = idOf(dragged);
    if (before.draggedGroup !== null) {
      await this.#deps.tiler.leave(before.draggedGroup, draggedId);
    }
    await this.#place(before, edge, activeId, draggedId);
  }
  async #place(before, edge, activeId, draggedId) {
    const { tiler, tabs } = this.#deps;
    const { group } = before;
    try {
      if (group === null) {
        await tiler.tile(LEADING.includes(edge) ? [draggedId, activeId] : [activeId, draggedId], LAYOUT_OF[edge]);
      } else {
        await tiler.join(group, draggedId, LEADING.includes(edge) ? "before" : "after");
      }
      await tabs.activate(draggedId);
    } catch (error) {
      await this.#undo(group === null ? () => tiler.untile([draggedId, activeId]) : () => tiler.leave(group, draggedId));
      throw error;
    }
  }
  async #undo(undo) {
    try {
      await undo();
    } catch (error) {
      this.#deps.logger.warn("could not undo the drop", error);
    }
  }
}
export {
  SplitDrop
};
