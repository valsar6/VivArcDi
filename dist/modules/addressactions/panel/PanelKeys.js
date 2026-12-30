const COLUMNS = 6;
const GRIDS = "[data-vivarcdi-extension-grid]";
const STEPS = /* @__PURE__ */ new Map([
  ["ArrowLeft", [0, -1]],
  ["ArrowRight", [0, 1]],
  ["ArrowUp", [-1, 0]],
  ["ArrowDown", [1, 0]]
]);
class PanelKeys {
  #grid;
  #tiles;
  /**
   * The arrow keys of the extension grids: Left and Right move the focus by one tile, Up and Down by a row
   * in the same column, or the last one of a shorter row. Each grid that is shown starts a new row, and the
   * focus stays where there is no tile.
   *
   * @param grid The element that holds the tiles or their grids, whose key presses are read.
   * @param tiles The selector of the tiles.
   */
  constructor(grid, tiles) {
    this.#grid = grid;
    this.#tiles = tiles;
  }
  /**
   * Starts listening.
   */
  start() {
    this.#grid.addEventListener("keydown", this.#onKeydown);
  }
  /**
   * Stops listening.
   */
  stop() {
    this.#grid.removeEventListener("keydown", this.#onKeydown);
  }
  #onKeydown = (event) => {
    const step = STEPS.get(event.key);
    if (step === void 0) return;
    const target = event.target;
    const rows = this.#rows();
    const row = rows.findIndex((tiles2) => tiles2.includes(target));
    if (row < 0) return;
    event.preventDefault();
    const [down, across] = step;
    if (across === 0) {
      this.#vertical(rows, target, row + down);
      return;
    }
    const tiles = rows.flat();
    tiles[tiles.indexOf(target) + across]?.focus();
  };
  #vertical(rows, from, to) {
    const column = rows.find((tiles) => tiles.includes(from))?.indexOf(from) ?? 0;
    const next = rows[to];
    next?.[Math.min(column, next.length - 1)]?.focus();
  }
  #rows() {
    const grids = Array.from(this.#grid.querySelectorAll(GRIDS));
    const shown = grids.length === 0 ? [this.#grid] : grids.filter((grid) => !grid.hasAttribute("hidden"));
    return shown.flatMap((grid) => {
      const tiles = Array.from(grid.querySelectorAll(this.#tiles));
      const count = Math.ceil(tiles.length / COLUMNS);
      return Array.from({ length: count }, (_, at) => tiles.slice(at * COLUMNS, (at + 1) * COLUMNS));
    });
  }
}
export {
  PanelKeys
};
