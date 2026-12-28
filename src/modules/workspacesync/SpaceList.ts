import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import type { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import { BookmarkFolderFinder } from '../../core/browser/bookmarks/BookmarkFolderFinder.js';
import type { StoreReader, StoreWriter } from './SyncStore.js';
import type { SpaceEntry } from './SpaceEntry.js';

const SPACES = 'Spaces';
const URL_PREFIX = 'https://vivarcdi.invalid/space/';

type ListWriter = StoreWriter & Pick<BookmarkWriter, 'move'>;

export class SpaceList {
  #reader: StoreReader;
  #writer: ListWriter;
  #folder: string;

  /**
   * The list of workspaces in the sync store: the folder `Spaces` of the sync folder, with one
   * bookmark for each workspace in Vivaldi's order. The title is the name, the address ends with
   * the sync id and the description holds the icon as JSON. Reading never creates anything.
   *
   * @param reader Read-only bookmarks.
   * @param writer The only way to change bookmarks.
   * @param folder The title of the sync folder.
   */
  constructor(reader: StoreReader, writer: ListWriter, folder: string) {
    this.#reader = reader;
    this.#writer = writer;
    this.#folder = folder;
  }

  /**
   * @returns The workspaces of the store, in order; null when the list folder does not exist.
   */
  public async read(): Promise<SpaceEntry[] | null> {
    const folder = BookmarkFolderFinder.find(await this.#reader.getTree(), [this.#folder, SPACES]);
    return folder === null ? null : (folder.children ?? []).flatMap((node) => SpaceList.#entryOf(node) ?? []);
  }

  /**
   * Makes the list in the store equal to the given one, touching only what differs.
   *
   * @param entries The workspaces to keep, in order.
   */
  public async write(entries: SpaceEntry[]): Promise<void> {
    const parentId = await this.#writer.ensurePath([this.#folder, SPACES]);
    const kept = await this.#dropUnwanted(parentId, entries);
    await this.#moveKept(parentId, kept, entries);
    for (const [index, entry] of entries.entries()) {
      const existing = kept.find((node) => SpaceList.#idOf(node) === entry.syncId);
      if (existing === undefined) {
        await this.#add(parentId, entry, index);
      } else {
        await this.#refresh(existing, entry);
      }
    }
  }

  /**
   * Adds one workspace at the end of the list and touches no other.
   *
   * @param entry The workspace to add.
   */
  public async append(entry: SpaceEntry): Promise<void> {
    await this.#add(await this.#writer.ensurePath([this.#folder, SPACES]), entry);
  }

  async #add(parentId: string, entry: SpaceEntry, index?: number): Promise<void> {
    const node = await this.#writer.create({ parentId, index, title: entry.name, url: `${URL_PREFIX}${entry.syncId}` });
    await this.#writer.describe(node.id, SpaceList.#describe(entry));
  }

  async #moveKept(parentId: string, kept: BookmarkNode[], entries: SpaceEntry[]): Promise<void> {
    const order = kept.map((node) => node.id);
    for (const [wanted, entry] of entries.entries()) {
      const node = kept.find((candidate) => SpaceList.#idOf(candidate) === entry.syncId);
      if (node === undefined) {
        continue;
      }
      const current = order.indexOf(node.id);
      if (current !== wanted) {
        await this.#writer.move(node.id, { parentId, index: current < wanted ? wanted + 1 : wanted });
        order.splice(current, 1);
        order.splice(Math.min(wanted, order.length), 0, node.id);
      }
    }
  }

  async #refresh(node: BookmarkNode, entry: SpaceEntry): Promise<void> {
    if (node.title !== entry.name) {
      await this.#writer.update(node.id, entry.name);
    }
    if (node.description !== SpaceList.#describe(entry)) {
      await this.#writer.describe(node.id, SpaceList.#describe(entry));
    }
  }

  async #dropUnwanted(parentId: string, entries: SpaceEntry[]): Promise<BookmarkNode[]> {
    const wanted = new Set(entries.map(({ syncId }) => syncId));
    const seen = new Set<string | null>();
    const kept: BookmarkNode[] = [];
    for (const node of await this.#writer.children(parentId)) {
      const id = SpaceList.#idOf(node);
      if (id !== null && wanted.has(id) && !seen.has(id)) {
        seen.add(id);
        kept.push(node);
      } else {
        await (node.children === undefined ? this.#writer.remove(node.id) : this.#writer.removeTree(node.id));
      }
    }
    return kept;
  }

  static #idOf(node: BookmarkNode): string | null {
    return node.url?.startsWith(URL_PREFIX) === true ? node.url.slice(URL_PREFIX.length) : null;
  }

  static #describe({ icon, iconId }: SpaceEntry): string {
    return JSON.stringify({ icon, iconId });
  }

  static #entryOf(node: BookmarkNode): SpaceEntry | null {
    const syncId = SpaceList.#idOf(node);
    if (syncId === null || syncId === '') {
      return null;
    }
    const { icon, iconId } = SpaceList.#parse(node.description);
    return { syncId, name: node.title, icon: typeof icon === 'string' ? icon : null, iconId: typeof iconId === 'number' ? iconId : null };
  }

  static #parse(description: string | undefined): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(description ?? '{}');
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
}
