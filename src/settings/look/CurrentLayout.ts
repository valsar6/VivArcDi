import type { PreviewShape, WavesApi } from '../../modules/settingspage/bridge/WavesProtocol.js';

/** The rows drawn while the tab bar has no known layout. */
export const PLAIN_ROWS: PreviewShape = { before: [{ kind: 'row', width: 'full', items: 1 }], after: [] };

/** The rows of buttons of the current tab bar layout, for the drawings that show another choice. */
export class CurrentLayout {
  readonly #watchers: Array<(rows: PreviewShape) => void> = [];
  #rows = PLAIN_ROWS;

  /**
   * Follows the current wave.
   *
   * @param waves The waves, over the bridge.
   * @returns Resolves when the current wave is known.
   */
  public async follow(waves: WavesApi): Promise<void> {
    const [all, current] = await Promise.all([waves.waves(), waves.current()]);
    const show = (id: string | null): void => {
      this.#rows = all.find((wave) => wave.id === id)?.preview ?? PLAIN_ROWS;
      this.#watchers.forEach((watcher) => watcher(this.#rows));
    };
    waves.onChange(show);
    show(current);
  }

  /** @param watcher Called with the rows now and each time they change. */
  public watch(watcher: (rows: PreviewShape) => void): void {
    this.#watchers.push(watcher);
    watcher(this.#rows);
  }
}
