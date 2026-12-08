const COLUMNS = 4;
const STEPS = /* @__PURE__ */ new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", -COLUMNS],
  ["ArrowDown", COLUMNS]
]);
class PanelKeys {
  #grid;
  #tiles;
  /**
   * The arrow keys of the extension grid: Left and Right move the focus by one tile, Up and Down by a row,
   * and the focus stays where there is no tile.
   *
   * @param grid The element that holds the tiles, whose key presses are read.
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
    const tiles = Array.from(this.#grid.querySelectorAll(this.#tiles));
    const index = tiles.indexOf(event.target);
    if (step === void 0 || index < 0) return;
    event.preventDefault();
    tiles[index + step]?.focus();
  };
}
export {
  PanelKeys
};
