const COLUMNS = 4;

const STEPS: ReadonlyMap<string, number> = new Map([
  ['ArrowLeft', -1],
  ['ArrowRight', 1],
  ['ArrowUp', -COLUMNS],
  ['ArrowDown', COLUMNS],
]);

export class PanelKeys {
  #grid: HTMLElement;
  #tiles: string;

  /**
   * The arrow keys of the extension grid: Left and Right move the focus by one tile, Up and Down by a row,
   * and the focus stays where there is no tile.
   *
   * @param grid The element that holds the tiles, whose key presses are read.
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
    const tiles = Array.from(this.#grid.querySelectorAll<HTMLElement>(this.#tiles));
    const index = tiles.indexOf(event.target as HTMLElement);
    if (step === undefined || index < 0) return;
    event.preventDefault();
    tiles[index + step]?.focus();
  };
}
