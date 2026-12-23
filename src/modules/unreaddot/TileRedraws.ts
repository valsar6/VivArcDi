import { TILE_ATTRIBUTE, TILES_ATTRIBUTE } from '../../shared/tabs/TabBarMarks.js';

const OWN_TILES = `[${TILES_ATTRIBUTE}], [${TILE_ATTRIBUTE}]`;

export class TileRedraws {
  #root: Element;
  #onDrawn: () => void;
  #observer: MutationObserver | null = null;

  /**
   * Tells when the Favorites tiles are drawn again, so the marks can be put back before the next paint.
   * It never reads the tabs or the layout.
   *
   * @param root An element that outlives the layout changes of Vivaldi, such as the browser element.
   * @param onDrawn Called once for each batch of changes that adds a grid or a tile.
   */
  constructor(root: Element, onDrawn: () => void) {
    this.#root = root;
    this.#onDrawn = onDrawn;
  }

  /**
   * Starts watching.
   */
  public start(): void {
    this.#observer = new MutationObserver((records) => {
      if (records.some((record) => TileRedraws.#drawsTiles(record))) {
        this.#onDrawn();
      }
    });
    this.#observer.observe(this.#root, { childList: true, subtree: true });
  }

  /**
   * Stops watching.
   */
  public stop(): void {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  static #drawsTiles(record: MutationRecord): boolean {
    const grid = record.target as Element;
    return grid.hasAttribute(TILES_ATTRIBUTE) || [...record.addedNodes].some(TileRedraws.#isOwnTiles);
  }

  static #isOwnTiles(node: Node): boolean {
    const element = node as Element;
    return typeof element.matches === 'function' && (element.matches(OWN_TILES) || element.querySelector(OWN_TILES) !== null);
  }
}
