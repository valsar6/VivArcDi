import type { Logger } from '../../core/support/Logger.js';
import type { DropAreaOverlay } from './DropAreaOverlay.js';
import type { Point } from './PageEdges.js';
import type { SavedPage } from './SavedPageTab.js';
import { SplitState } from './SplitState.js';
import type { SplitDrop } from './SplitDrop.js';

export interface DragSessionDependencies {
  /** The overlay of this drag, not yet started. */
  overlay: Pick<DropAreaOverlay, 'start' | 'arm' | 'move' | 'edge' | 'end'>;
  /** Reads the tabs once, when the drag starts. */
  state: Pick<SplitState, 'read'>;
  /** Carries out a claimed release. */
  drop: Pick<SplitDrop, 'run'>;
  /** Reports a read that fails. */
  logger: Logger;
}

export class DragSession {
  #page: SavedPage;
  #deps: DragSessionDependencies;
  #ended = false;

  /**
   * One drag of a link or tile: puts the overlay over the page at once, reads the tabs once to know where the
   * page may be dropped, and claims the release when an edge is shown.
   *
   * @param page The dragged link or tile.
   * @param dependencies What it collaborates with.
   */
  constructor(page: SavedPage, dependencies: DragSessionDependencies) {
    this.#page = page;
    this.#deps = dependencies;
  }

  /**
   * Puts the overlay over the page and starts reading the tabs. No edge is shown until the read ends.
   *
   * @param point Where the pointer is.
   */
  public start(point: Point): void {
    this.#deps.overlay.start();
    this.#deps.overlay.move(point);
    void this.#read();
  }

  /**
   * @param point Where the pointer is now.
   */
  public move(point: Point): void {
    this.#deps.overlay.move(point);
  }

  /**
   * Claims the release when an edge is shown and starts the drop; otherwise leaves the release to its source.
   *
   * @param event The cancelable release event.
   */
  public release(event: Event): void {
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
  public end(): void {
    this.#ended = true;
    this.#deps.overlay.end();
  }

  async #read(): Promise<void> {
    try {
      const snapshot = await this.#deps.state.read(this.#page);
      if (!this.#ended) {
        this.#deps.overlay.arm(SplitState.allowed(snapshot), SplitState.pagesOn(snapshot));
      }
    } catch (error) {
      this.#deps.logger.warn('could not read the tabs: no drop area for this drag', error);
    }
  }
}
