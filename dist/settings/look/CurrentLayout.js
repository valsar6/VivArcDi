const PLAIN_ROWS = { before: [{ kind: "row", width: "full", items: 1 }], after: [] };
class CurrentLayout {
  #watchers = [];
  #rows = PLAIN_ROWS;
  /**
   * Follows the current wave.
   *
   * @param waves The waves, over the bridge.
   * @returns Resolves when the current wave is known.
   */
  async follow(waves) {
    const [all, current] = await Promise.all([waves.waves(), waves.current()]);
    const show = (id) => {
      this.#rows = all.find((wave) => wave.id === id)?.preview ?? PLAIN_ROWS;
      this.#watchers.forEach((watcher) => watcher(this.#rows));
    };
    waves.onChange(show);
    show(current);
  }
  /** @param watcher Called with the rows now and each time they change. */
  watch(watcher) {
    this.#watchers.push(watcher);
    watcher(this.#rows);
  }
}
export {
  CurrentLayout,
  PLAIN_ROWS
};
