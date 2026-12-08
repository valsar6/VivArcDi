class ExtensionList {
  /**
   * The extensions the user sees: no themes or apps and not Vivaldi's own interface, those of the
   * toolbar first in its order, then the others as they came.
   *
   * @param installed Every installed item.
   * @param toolbar The extensions of Vivaldi's toolbar, in its order.
   * @param ownId The id of the extension that hosts VivArcDi.
   * @returns The extensions to show.
   */
  static of(installed, toolbar, ownId) {
    const positions = new Map(toolbar.map(({ id }, position) => [id, position]));
    const positionOf = ({ id }) => positions.get(id) ?? toolbar.length;
    return installed.filter(({ id, type }) => type === "extension" && id !== ownId).sort((first, second) => positionOf(first) - positionOf(second));
  }
}
export {
  ExtensionList
};
