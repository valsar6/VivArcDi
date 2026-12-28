class ImportJournal {
  #writer;
  #entries = [];
  /**
   * Remembers what an import added, in order, and takes it back. It lives in memory only.
   *
   * @param writer Reads the bookmarks and removes one at a time.
   */
  constructor(writer) {
    this.#writer = writer;
  }
  /** @returns Whether there is nothing to take back. */
  get empty() {
    return this.#entries.length === 0;
  }
  /** @param entry What was just added. */
  record(entry) {
    this.#entries.push(entry);
  }
  /**
   * Removes what was added, the last first. A bookmark that was renamed, moved or given another
   * address stays, and so does a folder that still holds something. After a refused removal another
   * call goes on from there; after a full one it does nothing.
   *
   * @returns How many bookmarks and folders were removed.
   * @throws {Error} When Vivaldi refuses to remove one.
   */
  async undo() {
    let removed = 0;
    for (let entry = this.#entries.at(-1); entry !== void 0; entry = this.#entries.at(-1)) {
      if (await this.#untouched(entry)) {
        await this.#writer.remove(entry.id);
        removed += 1;
      }
      this.#entries.pop();
    }
    return removed;
  }
  async #untouched({ id, title, url, parentId }) {
    const now = await this.#writer.get(id).catch(() => null);
    if (now === null || now.title !== title || now.url !== url || now.parentId !== parentId) {
      return false;
    }
    return url !== void 0 || (await this.#writer.children(id)).length === 0;
  }
}
export {
  ImportJournal
};
