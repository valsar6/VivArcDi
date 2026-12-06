import type { BookmarkNode } from '../../core/browser/bookmarks/BookmarkNode.js';
import type { BrowserBookmarks } from '../../core/browser/bookmarks/BrowserBookmarks.js';
import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { LabelKeys } from '../../core/browser/LinkLabels.js';
import type { LabelEvent, LinkLabels } from '../../core/browser/LinkLabels.js';
import type { Logger } from '../../core/support/Logger.js';
import { TabData } from '../../core/tabs/TabData.js';
import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { IconSync } from './IconSync.js';
import { LabelPlaces, PAGE_TOKEN } from './LabelPlaces.js';
import type { Place } from './LabelPlaces.js';
import type { WorkspaceSettings } from './WorkspaceSettings.js';

export interface LabelSyncParts {
  labels: Pick<LinkLabels, 'all' | 'get' | 'set' | 'onChange'>;
  settings: Pick<WorkspaceSettings, 'all' | 'set'>;
  bookmarks: Pick<BrowserBookmarks, 'getTree'>;
  tabs: Pick<BrowserTabs, 'query'>;
  names: Pick<WorkspaceNames, 'names' | 'nameOf'>;
  /** The titles of the base folder of the workspaces and of the Favorites folder. */
  folders: { base: string[]; favorites: string[] };
  logger: Logger;
}

const NAME_ENTRY = 'name:';

export class LabelSync {
  #parts: LabelSyncParts;
  #places: LabelPlaces;
  #icons: IconSync;
  #known = new Map<string, string | undefined>();
  #later = new Set<string>();
  #queue: Promise<void> = Promise.resolve();
  #stopListening: (() => void) | null = null;
  #warned = false;

  /**
   * Carries the custom names of saved rows and tiles through Vivaldi Sync, in the workspace settings
   * of 030: `name:uuid:<uuid>` for a link from a bookmark and `name:page:<address key>` for a tile
   * made from a pinned tab, with the name as the value and null for a removed name. The icons of folders
   * travel through `IconSync`; the icons of rows and the favicons stay on this computer. A name
   * applied from the store is not written back.
   *
   * @param parts The labels, the settings and what places a link in a workspace.
   */
  constructor(parts: LabelSyncParts) {
    this.#parts = parts;
    this.#places = new LabelPlaces(parts.names, parts.folders);
    this.#icons = new IconSync({ ...parts, places: this.#places });
  }

  /**
   * Remembers the names as they are and writes the next changes to the store.
   */
  public start(): void {
    this.#known = new Map([...this.#parts.labels.all()].map(([key, label]) => [key, label.name]));
    this.#stopListening = this.#parts.labels.onChange((event) => this.#changed(event));
    this.#icons.start();
  }

  /**
   * Stops listening to the labels.
   */
  public stop(): void {
    this.#stopListening?.();
    this.#stopListening = null;
    this.#icons.stop();
  }

  /**
   * @returns A promise that settles when the names written so far reached the store; never rejects.
   */
  public settled(): Promise<void> {
    return this.#queue.then(() => this.#icons.settled());
  }

  /**
   * Run after a sync pass: tries again the names that had to wait, then gives each label the name
   * the store holds for its link. Never throws.
   */
  public async apply(): Promise<void> {
    await this.#queue;
    try {
      await this.#retry();
      const tree = await this.#parts.bookmarks.getTree();
      for (const area of this.#places.areas()) {
        await this.#applyArea(area, await this.#parts.settings.all(area), tree);
      }
    } catch (error) {
      this.#warn(error);
    }
    await this.#icons.apply();
  }

  #changed({ key, fromSync }: LabelEvent): void {
    const name = this.#parts.labels.get(key)?.name;
    const changed = this.#known.get(key) !== name;
    this.#known.set(key, name);
    if (!fromSync && changed) {
      this.#queue = this.#queue.then(() => this.#write(key));
    }
  }

  async #write(key: string): Promise<void> {
    try {
      const place = await this.#place(key, await this.#parts.bookmarks.getTree());
      if (place === 'later') {
        this.#later.add(key);
      } else if (place !== null) {
        this.#later.delete(key);
        await this.#parts.settings.set(place.area, `${NAME_ENTRY}${place.token}`, this.#parts.labels.get(key)?.name ?? null);
      }
    } catch (error) {
      this.#warn(error);
    }
  }

  async #retry(): Promise<void> {
    for (const key of [...this.#later]) {
      await this.#write(key);
    }
  }

  async #place(key: string, tree: BookmarkNode[]): Promise<Place | 'later' | null> {
    return key.startsWith(PAGE_TOKEN) ? this.#pagePlace(key) : this.#places.place(key, tree);
  }

  async #pagePlace(key: string): Promise<Place | null> {
    const pinned = await this.#parts.tabs.query({ pinned: true, currentWindow: true });
    const tab = pinned.find((candidate) => LabelKeys.page(candidate) === key);
    if (tab === undefined) {
      return null;
    }
    const workspaceId = TabData.of(tab);
    const area = this.#parts.names.nameOf(workspaceId);
    return workspaceId !== null && area === null ? null : { area, token: key };
  }

  async #applyArea(area: string | null, settings: Record<string, unknown>, tree: BookmarkNode[]): Promise<void> {
    for (const [entry, value] of Object.entries(settings)) {
      const key = entry.startsWith(NAME_ENTRY) ? this.#places.keyOf(entry.slice(NAME_ENTRY.length), area, tree) : null;
      if (key !== null && (value === null || (typeof value === 'string' && value !== ''))) {
        await this.#applyName(key, value);
      }
    }
  }

  async #applyName(key: string, name: string | null): Promise<void> {
    if (this.#parts.labels.get(key)?.name !== (name ?? undefined)) {
      await this.#parts.labels.set(key, { name }, { fromSync: true });
    }
  }

  #warn(error: unknown): void {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn('the names of saved tabs cannot be synced', error);
    }
  }
}
