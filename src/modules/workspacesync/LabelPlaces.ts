import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import { LabelKeys } from '../../core/browser/LinkLabels.js';
import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { SyncNames } from './SyncNames.js';

export interface PlaceFolders {
  base: string[];
  favorites: string[];
}

export interface Place {
  /** The workspace name, or null outside any workspace. */
  area: string | null;
  /** `uuid:<uuid>` for a bookmark, `page:<address key>` for a tile made from a pinned tab. */
  token: string;
}

export interface BookmarkPlace extends Place {
  node: BookmarkNode;
}

const BOOKMARK_PREFIX = 'bookmark:';
export const UUID_TOKEN = 'uuid:';
export const PAGE_TOKEN = 'page:';

export class LabelPlaces {
  #names: Pick<WorkspaceNames, 'names'>;
  #folders: PlaceFolders;

  /**
   * Finds where a label lives in the workspace settings: the area of its bookmark and the token that
   * names it there, and the label key of a token read from the store.
   *
   * @param names The workspace names.
   * @param folders The titles of the base folder of the workspaces and of the Favorites folder.
   */
  constructor(names: Pick<WorkspaceNames, 'names'>, folders: PlaceFolders) {
    this.#names = names;
    this.#folders = folders;
  }

  /**
   * @param key A label key of a bookmark.
   * @param tree The bookmark tree.
   * @returns The place of the bookmark, `'later'` while it has no uuid, or null when the key is not a
   * bookmark key, the bookmark is gone or sits outside the base folder and the Favorites folder.
   */
  public place(key: string, tree: BookmarkNode[]): BookmarkPlace | 'later' | null {
    if (!key.startsWith(BOOKMARK_PREFIX)) {
      return null;
    }
    const found = LabelPlaces.#locate(tree, [], key.slice(BOOKMARK_PREFIX.length));
    const area = found === null ? undefined : this.#areaOf(found.path);
    if (found === null || area === undefined) {
      return null;
    }
    return found.node.uuid === undefined ? 'later' : { area, token: `${UUID_TOKEN}${found.node.uuid}`, node: found.node };
  }

  /**
   * @param token A token read from an entry of the store.
   * @param area The area of the settings it was read from.
   * @param tree The bookmark tree.
   * @returns The bookmark with that uuid when it sits in that area, or null.
   */
  public locate(token: string, area: string | null, tree: BookmarkNode[]): BookmarkNode | null {
    if (!token.startsWith(UUID_TOKEN)) {
      return null;
    }
    const found = LabelPlaces.#locate(tree, [], undefined, token.slice(UUID_TOKEN.length));
    return found !== null && this.#areaOf(found.path) === area ? found.node : null;
  }

  /**
   * @param token A token read from an entry of the store.
   * @param area The area of the settings it was read from.
   * @param tree The bookmark tree.
   * @returns The label key it stands for, or null when it matches no bookmark of that area.
   */
  public keyOf(token: string, area: string | null, tree: BookmarkNode[]): string | null {
    if (token.startsWith(PAGE_TOKEN)) {
      return token;
    }
    const node = this.locate(token, area, tree);
    return node === null ? null : LabelKeys.bookmark(node.id);
  }

  /**
   * @returns Every area of the settings: outside any workspace, then each workspace name.
   */
  public areas(): Array<string | null> {
    return [null, ...new Set(this.#names.names.filter((name) => !SyncNames.reserved(name)))];
  }

  #areaOf(path: string[]): string | null | undefined {
    const { base, favorites } = this.#folders;
    if (favorites.length > 0 && LabelPlaces.#endsWith(path, favorites)) {
      return null;
    }
    const start = base.length === 0 ? -1 : path.findIndex((_title, index) => LabelPlaces.#startsWith(path.slice(index), base));
    if (start < 0) {
      return undefined;
    }
    const inside = path[start + base.length];
    return inside !== undefined && this.#names.names.includes(inside) ? inside : null;
  }

  static #locate(nodes: BookmarkNode[], path: string[], id?: string, uuid?: string): { node: BookmarkNode; path: string[] } | null {
    for (const node of nodes) {
      if ((id !== undefined && node.id === id) || (uuid !== undefined && node.uuid === uuid)) {
        return { node, path };
      }
      const inside = node.children === undefined ? null : LabelPlaces.#locate(node.children, [...path, node.title], id, uuid);
      if (inside !== null) {
        return inside;
      }
    }
    return null;
  }

  static #startsWith(path: string[], head: string[]): boolean {
    return head.every((title, index) => path[index] === title);
  }

  static #endsWith(path: string[], tail: string[]): boolean {
    return path.length >= tail.length && LabelPlaces.#startsWith(path.slice(path.length - tail.length), tail);
  }
}
