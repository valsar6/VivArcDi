import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import type { BookmarkWriter, NewBookmark } from '../../core/browser/bookmarks/BookmarkWriter.js';

/** Called for each node the copier makes, with the node it copies and the id of the copy. */
export type CopiedNode = (from: BookmarkNode, toId: string) => void;

export type CopierWriter = Pick<BookmarkWriter, 'create' | 'get' | 'subTree' | 'removeTree'>;

export class BookmarkCopier {
  #writer: CopierWriter;

  /**
   * Copies bookmarks and bookmark folders into another folder. The originals are only read. A
   * folder is copied with all its levels, in order, and its separators are left out. When a write
   * fails, the copies already made are removed, so no half-made folder stays.
   *
   * @param writer Reads, creates and removes the bookmarks.
   */
  constructor(writer: CopierWriter) {
    this.#writer = writer;
  }

  /**
   * @param ids The bookmarks or folders to copy, in the order they get in the target.
   * @param parentId The folder that receives the copies.
   * @param index Position of the first copy among the children of the folder; omitted, the end.
   * @param onCopy Called after each bookmark or folder is made, the ones inside a folder included.
   * @returns The ids of the copies, in order; empty when the target is one of the folders to copy
   * or inside one of them, and nothing was copied.
   */
  public async copy(ids: string[], parentId: string, index?: number, onCopy?: CopiedNode): Promise<string[]> {
    const nodes: BookmarkNode[] = [];
    for (const id of ids) {
      nodes.push(await this.#writer.subTree(id));
    }
    if (await this.#isInside(parentId, nodes)) {
      return [];
    }
    const made: string[] = [];
    try {
      for (const node of nodes.filter((candidate) => candidate.separator !== true)) {
        const created = await this.#writer.create({ parentId, index: index === undefined ? undefined : index + made.length, ...BookmarkCopier.#details(node) });
        made.push(created.id);
        onCopy?.(node, created.id);
        await this.#copyChildren(node, created.id, onCopy);
      }
    } catch (error) {
      await this.#undo(made);
      throw error;
    }
    return made;
  }

  async #copyChildren(node: BookmarkNode, parentId: string, onCopy?: CopiedNode): Promise<void> {
    for (const child of (node.children ?? []).filter((candidate) => candidate.separator !== true)) {
      const created = await this.#writer.create({ parentId, ...BookmarkCopier.#details(child) });
      onCopy?.(child, created.id);
      await this.#copyChildren(child, created.id, onCopy);
    }
  }

  async #isInside(folderId: string, nodes: BookmarkNode[]): Promise<boolean> {
    const dragged = new Set(nodes.filter((node) => node.children !== undefined).map((node) => node.id));
    let current: string | undefined = folderId;
    while (current !== undefined) {
      if (dragged.has(current)) {
        return true;
      }
      current = (await this.#writer.get(current)).parentId;
    }
    return false;
  }

  async #undo(ids: string[]): Promise<void> {
    for (const id of ids) {
      await this.#writer.removeTree(id).catch(() => undefined);
    }
  }

  static #details(node: BookmarkNode): Pick<NewBookmark, 'title' | 'url'> {
    return node.url === undefined ? { title: node.title } : { title: node.title, url: node.url };
  }
}
