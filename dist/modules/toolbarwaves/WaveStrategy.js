import { ListComposer } from "./ListComposer.js";
import { LAYOUT_BUTTONS } from "./ToolbarButtons.js";
function fullRow(items = 1) {
  return { kind: "row", width: "full", items };
}
function fitGroup(items) {
  return { kind: "group", width: "fit", items };
}
const SPACER_ROW = { kind: "spacer", width: "full", items: 1 };
const LAYOUT = new ListComposer(new Set(LAYOUT_BUTTONS));
const NO_LISTS = { before: [], after: [] };
const NO_CONTEXT = { backup: null, defaults: NO_LISTS };
const sameList = (left, right) => left.length === right.length && left.every((id, index) => id === right[index]);
class WaveStrategy {
  /**
   * Compares the layout buttons of a pair of lists, in order, with the table of the wave; other buttons are ignored.
   * @param lists - The lists to compare.
   * @returns True when the layout buttons of both lists are equal to the wave's own.
   */
  matches(lists) {
    const own = this.lists(NO_CONTEXT);
    const { before, after } = LAYOUT.layoutOf(lists);
    return sameList(own.before, before) && sameList(own.after, after);
  }
}
export {
  SPACER_ROW,
  WaveStrategy,
  fitGroup,
  fullRow
};
