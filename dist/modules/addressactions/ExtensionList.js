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
  /**
   * The list split as the panel shows it, each part in the order given. A pinned extension that is off is
   * with those that are off.
   *
   * @param list The extensions to show.
   * @param isPinned Whether an extension is pinned.
   * @returns The pinned ones, the other ones that are on and the ones that are off.
   */
  static groups(list, isPinned) {
    const enabled = list.filter((extension) => extension.enabled);
    return {
      pinned: enabled.filter(({ id }) => isPinned(id)),
      on: enabled.filter(({ id }) => !isPinned(id)),
      off: list.filter((extension) => !extension.enabled)
    };
  }
}
export {
  ExtensionList
};
