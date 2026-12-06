const NESTED_FAILED_TEXT = "Could not create the folder";
class NestedFolders {
  #deps;
  /**
   * The command `New Nested Folder…`: creates `Untitled` as the last child of a folder, opens the
   * folder and starts editing the name of the new one. When the bookmark cannot be written, nothing
   * else changes and a toast says it; `WorkspaceFavorites` logs the problem.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * @param parentId The bookmark id of the folder that gets the new one.
   */
  async create(parentId) {
    const { favorites, openFolders, redraw, view, notify } = this.#deps;
    const id = await favorites.addFolder({ parentId });
    if (id === null) {
      notify(NESTED_FAILED_TEXT, "error");
      return;
    }
    openFolders.open(parentId);
    redraw();
    view.edit(id);
  }
}
export {
  NESTED_FAILED_TEXT,
  NestedFolders
};
