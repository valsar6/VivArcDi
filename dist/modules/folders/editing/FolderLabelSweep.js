const BOOKMARK_KEY = "bookmark:";
class FolderLabelSweep {
  #deps;
  /**
   * Clears, at start, the labels of bookmarks whose id is in no node of the bookmark tree, so the
   * icons of folders that were removed for good do not pile up. A folder in the Trash is still in
   * the tree and keeps its label, so a restored folder keeps its icon. An empty tree or one that
   * cannot be read clears nothing.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Reads the tree and clears the labels of the missing bookmarks; never throws.
   */
  async run() {
    try {
      const tree = await this.#deps.tree();
      if (tree.length === 0) {
        return;
      }
      const ids = FolderLabelSweep.#idsOf(tree);
      for (const key of [...this.#deps.labels.all().keys()]) {
        if (key.startsWith(BOOKMARK_KEY) && !ids.has(key.slice(BOOKMARK_KEY.length))) {
          await this.#deps.labels.clear(key);
        }
      }
    } catch (error) {
      this.#deps.logger.warn("could not clean the labels of removed folders", error);
    }
  }
  static #idsOf(nodes) {
    return new Set(nodes.flatMap((node) => [node.id, ...FolderLabelSweep.#idsOf(node.children ?? [])]));
  }
}
export {
  FolderLabelSweep
};
