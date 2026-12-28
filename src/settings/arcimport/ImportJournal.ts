import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import type { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';

/** A bookmark or folder as the import made it. */
export type JournalEntry = Pick<BookmarkNode, 'id' | 'title' | 'url' | 'parentId'>;

export type JournalWriter = Pick<BookmarkWriter, 'get' | 'children' | 'remove'>;

export class ImportJournal {
  readonly #writer: JournalWriter;
  readonly #entries: JournalEntry[] = [];

  /**
   * Remembers what an import added, in order, and takes it back. It lives in memory only.
   *
   * @param writer Reads the bookmarks and removes one at a time.
   */
  constructor(writer: JournalWriter) {
    this.#writer = writer;
  }

  /** @returns Whether there is nothing to take back. */
  public get empty(): boolean {
    return this.#entries.length === 0;
  }

  /** @param entry What was just added. */
  public record(entry: JournalEntry): void {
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
  public async undo(): Promise<number> {
    let removed = 0;
    for (let entry = this.#entries.at(-1); entry !== undefined; entry = this.#entries.at(-1)) {
      if (await this.#untouched(entry)) {
        await this.#writer.remove(entry.id);
        removed += 1;
      }
      this.#entries.pop();
    }
    return removed;
  }

  async #untouched({ id, title, url, parentId }: JournalEntry): Promise<boolean> {
    const now = await this.#writer.get(id).catch(() => null);
    if (now === null || now.title !== title || now.url !== url || now.parentId !== parentId) {
      return false;
    }
    return url !== undefined || (await this.#writer.children(id)).length === 0;
  }
}
