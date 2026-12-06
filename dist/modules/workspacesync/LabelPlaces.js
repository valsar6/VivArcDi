import { LabelKeys } from "../../core/browser/LinkLabels.js";
import { SyncNames } from "./SyncNames.js";
const BOOKMARK_PREFIX = "bookmark:";
const UUID_TOKEN = "uuid:";
const PAGE_TOKEN = "page:";
class LabelPlaces {
  #names;
  #folders;
  /**
   * Finds where a label lives in the workspace settings: the area of its bookmark and the token that
   * names it there, and the label key of a token read from the store.
   *
   * @param names The workspace names.
   * @param folders The titles of the base folder of the workspaces and of the Favorites folder.
   */
  constructor(names, folders) {
    this.#names = names;
    this.#folders = folders;
  }
  /**
   * @param key A label key of a bookmark.
   * @param tree The bookmark tree.
   * @returns The place of the bookmark, `'later'` while it has no uuid, or null when the key is not a
   * bookmark key, the bookmark is gone or sits outside the base folder and the Favorites folder.
   */
  place(key, tree) {
    if (!key.startsWith(BOOKMARK_PREFIX)) {
      return null;
    }
    const found = LabelPlaces.#locate(tree, [], key.slice(BOOKMARK_PREFIX.length));
    const area = found === null ? void 0 : this.#areaOf(found.path);
    if (found === null || area === void 0) {
      return null;
    }
    return found.node.uuid === void 0 ? "later" : { area, token: `${UUID_TOKEN}${found.node.uuid}`, node: found.node };
  }
  /**
   * @param token A token read from an entry of the store.
   * @param area The area of the settings it was read from.
   * @param tree The bookmark tree.
   * @returns The bookmark with that uuid when it sits in that area, or null.
   */
  locate(token, area, tree) {
    if (!token.startsWith(UUID_TOKEN)) {
      return null;
    }
    const found = LabelPlaces.#locate(tree, [], void 0, token.slice(UUID_TOKEN.length));
    return found !== null && this.#areaOf(found.path) === area ? found.node : null;
  }
  /**
   * @param token A token read from an entry of the store.
   * @param area The area of the settings it was read from.
   * @param tree The bookmark tree.
   * @returns The label key it stands for, or null when it matches no bookmark of that area.
   */
  keyOf(token, area, tree) {
    if (token.startsWith(PAGE_TOKEN)) {
      return token;
    }
    const node = this.locate(token, area, tree);
    return node === null ? null : LabelKeys.bookmark(node.id);
  }
  /**
   * @returns Every area of the settings: outside any workspace, then each workspace name.
   */
  areas() {
    return [null, ...new Set(this.#names.names.filter((name) => !SyncNames.reserved(name)))];
  }
  #areaOf(path) {
    const { base, favorites } = this.#folders;
    if (favorites.length > 0 && LabelPlaces.#endsWith(path, favorites)) {
      return null;
    }
    const start = base.length === 0 ? -1 : path.findIndex((_title, index) => LabelPlaces.#startsWith(path.slice(index), base));
    if (start < 0) {
      return void 0;
    }
    const inside = path[start + base.length];
    return inside !== void 0 && this.#names.names.includes(inside) ? inside : null;
  }
  static #locate(nodes, path, id, uuid) {
    for (const node of nodes) {
      if (id !== void 0 && node.id === id || uuid !== void 0 && node.uuid === uuid) {
        return { node, path };
      }
      const inside = node.children === void 0 ? null : LabelPlaces.#locate(node.children, [...path, node.title], id, uuid);
      if (inside !== null) {
        return inside;
      }
    }
    return null;
  }
  static #startsWith(path, head) {
    return head.every((title, index) => path[index] === title);
  }
  static #endsWith(path, tail) {
    return path.length >= tail.length && LabelPlaces.#startsWith(path.slice(path.length - tail.length), tail);
  }
}
export {
  LabelPlaces,
  PAGE_TOKEN,
  UUID_TOKEN
};
