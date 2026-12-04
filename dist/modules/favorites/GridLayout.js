class GridLayout {
  #settings;
  #ResizeObserver;
  #observer = null;
  #strip = null;
  #tiles = 0;
  #extra = 0;
  #width = 0;
  /**
   * Sizes the Favorites grid: picks the column count from the tile count and the tab bar width,
   * and exposes the sizes to the stylesheet as CSS variables on the tab strip.
   *
   * @param settings Grid sizes.
   * @param ResizeObserverClass Replaceable in tests.
   */
  constructor(settings, ResizeObserverClass = globalThis.ResizeObserver) {
    this.#settings = settings;
    this.#ResizeObserver = ResizeObserverClass;
  }
  /**
   * Computes the columns of a row, as in Arc: up to `maxColumns`, fewer when there are fewer
   * tiles so they stretch to fill the row, half when one tile more than a row would be left alone
   * (four tiles make a square), and fewer when the tab bar is too narrow for them.
   *
   * @param width Inner width of the tab strip, in pixels; 0 when not measured yet.
   * @param tiles How many tiles the grid holds.
   * @param settings Grid sizes.
   * @returns The column count, at least 1.
   */
  static columnsFor(width, tiles, { maxColumns, tileMinWidth, gap }) {
    const fitting = width > 0 ? Math.floor((width + gap) / (tileMinWidth + gap)) : maxColumns;
    const wanted = tiles === maxColumns + 1 ? Math.ceil(tiles / 2) : tiles;
    return Math.max(1, Math.min(maxColumns, wanted, fitting));
  }
  /**
   * Follows a tab strip: sets its variables and keeps the column count in step with its width
   * and its tile count. Passing another strip, or null, releases the previous one.
   *
   * @param strip The tab strip laid out as a grid.
   * @param tiles How many tiles the strip holds.
   */
  follow(strip, tiles = 0) {
    this.#tiles = tiles;
    if (strip === this.#strip) {
      this.#setColumns();
      return;
    }
    this.release();
    if (strip === null) {
      return;
    }
    this.#strip = strip;
    this.#width = strip.clientWidth;
    const { tileHeight, gap } = this.#settings;
    strip.style.setProperty("--vivarcdi-favorites-tile-height", `${tileHeight}px`);
    strip.style.setProperty("--vivarcdi-favorites-gap", `${gap}px`);
    this.#setColumns();
    this.#observer = new this.#ResizeObserver(([entry]) => {
      if (entry !== void 0) {
        this.#width = entry.contentRect.width;
        this.#setColumns();
      }
    });
    this.#observer.observe(strip);
  }
  /**
   * Adds the tiles a drop will leave to the count the columns come from, until called again.
   * Used while a tab is dragged over the grid, so the preview shows the layout the drop produces.
   *
   * @param extra How many more tiles the preview shows than the grid holds.
   */
  preview(extra) {
    this.#extra = extra;
    this.#setColumns();
  }
  /**
   * Stops following the current strip and removes its variables.
   */
  release() {
    this.#observer?.disconnect();
    this.#observer = null;
    if (this.#strip === null) {
      return;
    }
    for (const name of ["columns", "tile-height", "gap"]) {
      this.#strip.style.removeProperty(`--vivarcdi-favorites-${name}`);
    }
    this.#strip = null;
  }
  #setColumns() {
    const columns = GridLayout.columnsFor(this.#width, this.#tiles + this.#extra, this.#settings);
    this.#strip?.style.setProperty("--vivarcdi-favorites-columns", String(columns));
  }
}
export {
  GridLayout
};
