import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import type { BrowserBookmarks } from '../../core/browser/bookmarks/BrowserBookmarks.js';
import { LabelKeys } from '../../core/browser/LinkLabels.js';
import type { LabelEvent, LinkLabels } from '../../core/browser/LinkLabels.js';
import type { Logger } from '../../core/support/Logger.js';
import type { LabelPlaces } from './LabelPlaces.js';
import type { WorkspaceSettings } from './WorkspaceSettings.js';

export interface IconSyncParts {
  labels: Pick<LinkLabels, 'all' | 'get' | 'set' | 'onChange'>;
  settings: Pick<WorkspaceSettings, 'all' | 'set'>;
  bookmarks: Pick<BrowserBookmarks, 'getTree'>;
  places: LabelPlaces;
  logger: Logger;
}

const ICON_ENTRY = 'icon:';
const FORMAT_VERSION = 1;

const symbolOf = (label: { icon?: { emoji: string } | { symbol: string } } | undefined): string | undefined =>
  label?.icon !== undefined && 'symbol' in label.icon ? label.icon.symbol : undefined;

const readValue = (value: unknown): { symbol: string | undefined } | null => {
  if (value === null) {
    return { symbol: undefined };
  }
  const { v, symbol } = (typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return v === FORMAT_VERSION && typeof symbol === 'string' && symbol !== '' ? { symbol } : null;
};

export class IconSync {
  #parts: IconSyncParts;
  #known = new Map<string, string | undefined>();
  #later = new Set<string>();
  #queue: Promise<void> = Promise.resolve();
  #stopListening: (() => void) | null = null;
  #warned = false;

  /**
   * Carries the symbol of a folder through Vivaldi Sync, in the workspace settings of 030, under
   * `icon:uuid:<uuid>` with `{ "v": 1, "symbol": "<id>" }` as the value and null for a removed icon.
   * Only folders carry icons. A value that is not of that form, such as one of a newer version, is
   * ignored and never overwritten or deleted. An icon applied from the store is not written back.
   *
   * @param parts The labels, the settings and what places a folder in a workspace.
   */
  constructor(parts: IconSyncParts) {
    this.#parts = parts;
  }

  /**
   * Remembers the icons as they are and writes the next changes to the store.
   */
  public start(): void {
    this.#known = new Map([...this.#parts.labels.all()].map(([key, label]) => [key, symbolOf(label)]));
    this.#stopListening = this.#parts.labels.onChange((event) => this.#changed(event));
  }

  /**
   * Stops listening to the labels.
   */
  public stop(): void {
    this.#stopListening?.();
    this.#stopListening = null;
  }

  /**
   * @returns A promise that settles when the icons written so far reached the store; never rejects.
   */
  public settled(): Promise<void> {
    return this.#queue;
  }

  /**
   * Run after a sync pass: tries again the icons that had to wait, then gives each folder the icon
   * the store holds for it. Never throws.
   */
  public async apply(): Promise<void> {
    await this.#queue;
    try {
      for (const key of [...this.#later]) {
        await this.#write(key);
      }
      const tree = await this.#parts.bookmarks.getTree();
      for (const area of this.#parts.places.areas()) {
        await this.#applyArea(area, await this.#parts.settings.all(area), tree);
      }
    } catch (error) {
      this.#warn(error);
    }
  }

  #changed({ key, fromSync }: LabelEvent): void {
    const symbol = symbolOf(this.#parts.labels.get(key));
    const changed = this.#known.get(key) !== symbol;
    this.#known.set(key, symbol);
    if (!fromSync && changed) {
      this.#queue = this.#queue.then(() => this.#write(key));
    }
  }

  async #write(key: string): Promise<void> {
    try {
      const place = this.#parts.places.place(key, await this.#parts.bookmarks.getTree());
      if (place === 'later') {
        this.#later.add(key);
      } else if (place !== null && place.node.children !== undefined) {
        this.#later.delete(key);
        const symbol = symbolOf(this.#parts.labels.get(key));
        await this.#parts.settings.set(place.area, `${ICON_ENTRY}${place.token}`, symbol === undefined ? null : { v: FORMAT_VERSION, symbol });
      }
    } catch (error) {
      this.#warn(error);
    }
  }

  async #applyArea(area: string | null, settings: Record<string, unknown>, tree: BookmarkNode[]): Promise<void> {
    for (const [entry, value] of Object.entries(settings)) {
      const node = entry.startsWith(ICON_ENTRY) ? this.#parts.places.locate(entry.slice(ICON_ENTRY.length), area, tree) : null;
      const read = readValue(value);
      if (node?.children !== undefined && read !== null) {
        await this.#applySymbol(LabelKeys.bookmark(node.id), read.symbol);
      }
    }
  }

  async #applySymbol(key: string, symbol: string | undefined): Promise<void> {
    if (symbolOf(this.#parts.labels.get(key)) !== symbol) {
      await this.#parts.labels.set(key, { icon: symbol === undefined ? null : { symbol } }, { fromSync: true });
    }
  }

  #warn(error: unknown): void {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn('the icons of folders cannot be synced', error);
    }
  }
}
