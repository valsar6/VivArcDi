import { ArcColorReader } from './ArcColorReader.js';
import type { ArcFolder, ArcNode, ArcSidebar, ArcSpace } from './ArcSidebar.js';

type Json = Readonly<Record<string, unknown>>;

const UNTITLED = 'Untitled';
const SPLIT_SEPARATOR = ' + ';

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});
const listOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? (value as unknown[]) : []);
const textOf = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');
const isId = (value: unknown): value is string => typeof value === 'string';

/** The text is not a sidebar file of Arc. */
export class ArcFormatError extends Error {
  public override readonly name = 'ArcFormatError';
}

/** Reads Arc's `StorableSidebar.json`. With `ArcColorReader`, the only class that knows its format. */
export class ArcSidebarReader {
  readonly #items: ReadonlyMap<string, Json>;

  private constructor(items: readonly unknown[]) {
    this.#items = new Map(items.map(objectOf).flatMap((item) => (isId(item['id']) ? [[item['id'], item] as const] : [])));
  }

  /**
   * @param text The text of the file.
   * @returns Its Favorites and spaces, in Arc's order.
   * @throws {ArcFormatError} When the text is not JSON or holds no spaces.
   */
  public static read(text: string): ArcSidebar {
    const containers = listOf(objectOf(ArcSidebarReader.#parse(text)['sidebar'])['containers']).map(objectOf);
    const container = containers.find((candidate) => Array.isArray(candidate['spaces'])) ?? {};
    const spaces = listOf(container['spaces']).map(objectOf).filter((space) => Array.isArray(space['newContainerIDs']));
    if (spaces.length === 0) {
      throw new ArcFormatError('the file holds no spaces of Arc');
    }
    const reader = new ArcSidebarReader(listOf(container['items']));
    return {
      favorites: listOf(container['topAppsContainerIDs']).flatMap((id) => reader.#inside(id)),
      spaces: spaces.map((space) => reader.#space(space)),
    };
  }

  #space(space: Json): ArcSpace {
    const { pinned, open } = ArcSidebarReader.#containers(listOf(space['newContainerIDs']));
    return { name: textOf(space['title']), pinned: this.#inside(pinned), open: this.#inside(open), color: ArcColorReader.read(space['customInfo']) };
  }

  #inside(id: unknown): readonly ArcNode[] {
    const item = isId(id) ? this.#items.get(id) : undefined;
    return item === undefined ? [] : this.#children(item, new Set([id as string]));
  }

  #children(item: Json, above: ReadonlySet<string>): readonly ArcNode[] {
    return listOf(item['childrenIds']).flatMap((id) => {
      const child = isId(id) && !above.has(id) ? this.#items.get(id) : undefined;
      return child === undefined ? [] : this.#nodes(child, new Set([...above, id as string]));
    });
  }

  #nodes(item: Json, above: ReadonlySet<string>): readonly ArcNode[] {
    const data = objectOf(item['data']);
    if ('tab' in data) {
      return ArcSidebarReader.#link(textOf(item['title']), objectOf(data['tab']));
    }
    const children = this.#children(item, above);
    if ('list' in data) {
      return [ArcSidebarReader.#folder(textOf(item['title']), children)];
    }
    if ('splitView' in data) {
      const names = children.map(({ title }) => title).join(SPLIT_SEPARATOR);
      return children.length === 0 ? [] : [ArcSidebarReader.#folder(textOf(item['title']) || names, children)];
    }
    return children;
  }

  static #link(title: string, tab: Json): readonly ArcNode[] {
    const url = textOf(tab['savedURL']);
    return url === '' ? [] : [{ kind: 'link', title: title || textOf(tab['savedTitle']) || url, url }];
  }

  static #folder(title: string, children: readonly ArcNode[]): ArcFolder {
    return { kind: 'folder', title: title || UNTITLED, children };
  }

  static #containers(marked: readonly unknown[]): { pinned: string | undefined; open: string | undefined } {
    const ids = marked.filter(isId);
    const after = (marker: string): string | undefined => marked.filter((value, index): value is string => isId(value) && marker in objectOf(marked[index - 1])).at(0);
    const pinned = after('pinned');
    const open = after('unpinned');
    if (pinned === undefined && open === undefined) {
      return { pinned: ids[0], open: ids[1] };
    }
    return { pinned: pinned ?? ids.find((id) => id !== open), open: open ?? ids.find((id) => id !== pinned) };
  }

  static #parse(text: string): Json {
    try {
      return objectOf(JSON.parse(text));
    } catch {
      throw new ArcFormatError('the file is not JSON');
    }
  }
}
