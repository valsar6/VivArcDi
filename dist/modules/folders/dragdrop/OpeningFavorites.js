class OpeningFavorites {
  #deps;
  /**
   * The favorites the drops write to: after a tab, a link or a bookmark dropped on a folder row was
   * written, that folder opens, at any depth. A drop that wrote nothing leaves the folder as it is.
   * The rows are drawn at once, with no animation, which only a click starts.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /** @see WorkspaceFavorites.add */
  async add(tab, place = {}) {
    return this.#opened(await this.#deps.favorites.add(tab, place), "added", place);
  }
  /** @see WorkspaceFavorites.addLink */
  async addLink(page, place = {}) {
    return this.#opened(await this.#deps.favorites.addLink(page, place), "added", place);
  }
  /** @see WorkspaceFavorites.copy */
  async copy(ids, place = {}) {
    return this.#opened(await this.#deps.favorites.copy(ids, place), "copied", place);
  }
  /** @see WorkspaceFavorites.take */
  take(target) {
    return this.#deps.favorites.take(target);
  }
  #opened(result, success, { parentId }) {
    if (result === success && parentId !== void 0) {
      this.#deps.openFolders.open(parentId);
      this.#deps.redraw();
    }
    return result;
  }
}
export {
  OpeningFavorites
};
