import { PINNED_TILE_SOURCE, TILE_ATTRIBUTE, TILE_SOURCE_ATTRIBUTE } from "../../shared/tabs/TabBarMarks.js";
const UNREAD_ATTRIBUTE = "data-vivarcdi-unread";
class DotMarks {
  #document;
  /**
   * Puts the unread mark on the tiles of the Favorites and of the pinned tabs. The dot itself is
   * drawn by the style from the mark.
   *
   * @param document The document of Vivaldi's window.
   */
  constructor(document) {
    this.#document = document;
  }
  /**
   * Marks the tiles that are unread and unmarks the others, changing only what differs.
   *
   * @param unread The ids of the unread tiles.
   */
  apply(unread) {
    for (const tile of this.#document.querySelectorAll(`[${TILE_ATTRIBUTE}]`)) {
      const ids = DotMarks.#isPinned(tile) ? unread.pinned : unread.favorites;
      const want = ids.has(tile.getAttribute(TILE_ATTRIBUTE) ?? "");
      if (tile.hasAttribute(UNREAD_ATTRIBUTE) !== want) {
        tile.toggleAttribute(UNREAD_ATTRIBUTE, want);
      }
    }
  }
  /**
   * Removes the mark from every tile.
   */
  clear() {
    this.#document.querySelectorAll(`[${UNREAD_ATTRIBUTE}]`).forEach((tile) => tile.removeAttribute(UNREAD_ATTRIBUTE));
  }
  static #isPinned(tile) {
    return tile.parentElement?.getAttribute(TILE_SOURCE_ATTRIBUTE) === PINNED_TILE_SOURCE;
  }
}
export {
  DotMarks,
  UNREAD_ATTRIBUTE
};
