import { LabelIcon } from "./LabelIcon.js";
import { button, CELL_ATTRIBUTE, GRID_ATTRIBUTE, make } from "./PickerDom.js";
const HEADING_ATTRIBUTE = "data-vivarcdi-picker-heading";
class SymbolGrid {
  /**
   * Builds the grid of the `Icons` tab: one button for each symbol.
   *
   * @param document The browser window document.
   * @param symbols The symbols to draw, in order.
   * @param choose Called with `{ icon: { symbol } }` when a button is pressed.
   * @returns The grid element.
   */
  static create(document, symbols, choose) {
    const grid = make(document, "div", { [GRID_ATTRIBUTE]: "icons" });
    let group;
    symbols.forEach(({ id, label, path, group: next }) => {
      if (next !== void 0 && next !== group) {
        grid.append(Object.assign(make(document, "div", { [HEADING_ATTRIBUTE]: "" }), { textContent: next }));
      }
      group = next;
      const cell = button(document, label, { [CELL_ATTRIBUTE]: id }, () => choose({ icon: { symbol: id } }));
      cell.append(LabelIcon.glyph(document, path));
      grid.append(cell);
    });
    return grid;
  }
}
export {
  HEADING_ATTRIBUTE,
  SymbolGrid
};
