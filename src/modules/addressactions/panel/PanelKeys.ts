const COLUMNS = 6;
const GRIDS = '[data-vivarcdi-extension-grid]';

const STEPS: ReadonlyMap<string, readonly [rows: number, tiles: number]> = new Map([
  ['ArrowLeft', [0, -1]],
  ['ArrowRight', [0, 1]],
  ['ArrowUp', [-1, 0]],
  ['ArrowDown', [1, 0]],
]);

export class PanelKeys {
  #grid: HTMLElement;
  #tiles: string;

  /**
   * The arrow keys of the extension grids: Left and Right move the focus by one tile, Up and Down by a row
   * in the same column, or the last one of a shorter row. Each grid that is shown starts a new row, and the
   * focus stays where there is no tile.
   *
   * @param grid The element that holds the tiles or their grids, whose key presses are read.
   * @param tiles The selector of the tiles.
   */
  constructor(grid: HTMLElement, tiles: string) {
    this.#grid = grid;
    this.#tiles = tiles;
  }

  /**
   * Starts listening.
   */
  public start(): void {
    this.#grid.addEventListener('keydown', this.#onKeydown);
  }

  /**
   * Stops listening.
   */
  public stop(): void {
    this.#grid.removeEventListener('keydown', this.#onKeydown);
  }

  readonly #onKeydown = (event: KeyboardEvent): void => {
    const step = STEPS.get(event.key);
    if (step === undefined) return;
    const target = event.target as HTMLElement;
    const rows = this.#rows();
    const row = rows.findIndex((tiles) => tiles.includes(target));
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

  #vertical(rows: readonly HTMLElement[][], from: HTMLElement, to: number): void {
    const column = rows.find((tiles) => tiles.includes(from))?.indexOf(from) ?? 0;
    const next = rows[to];
    next?.[Math.min(column, next.length - 1)]?.focus();
  }

  #rows(): HTMLElement[][] {
    const grids = Array.from(this.#grid.querySelectorAll<HTMLElement>(GRIDS));
    const shown = grids.length === 0 ? [this.#grid] : grids.filter((grid) => !grid.hasAttribute('hidden'));
    return shown.flatMap((grid) => {
      const tiles = Array.from(grid.querySelectorAll<HTMLElement>(this.#tiles));
      const count = Math.ceil(tiles.length / COLUMNS);
      return Array.from({ length: count }, (_, at) => tiles.slice(at * COLUMNS, (at + 1) * COLUMNS));
    });
  }
}
