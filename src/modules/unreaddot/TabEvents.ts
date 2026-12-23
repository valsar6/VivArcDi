import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { Logger } from '../../core/support/Logger.js';

export type TabEventsApi = Pick<BrowserTabs, 'onUpdated' | 'onActivated' | 'onRemoved' | 'onCreated'>;

const CHANGES_THAT_MATTER = ['title', 'status', 'discarded', 'pinned', 'vivExtData'];

export class TabEvents {
  #tabs: TabEventsApi;
  #logger: Logger;
  #onChange: () => void;
  #unsubscribe: Array<() => void> = [];

  /**
   * Follows the tab events that can change the unread tiles.
   *
   * @param tabs Tabs API.
   * @param logger Reports an event that is missing.
   * @param onChange Called after every event that can change what is unread.
   */
  constructor(tabs: TabEventsApi, logger: Logger, onChange: () => void) {
    this.#tabs = tabs;
    this.#logger = logger;
    this.#onChange = onChange;
  }

  /**
   * Subscribes to the events. A missing event is warned once and the others stay subscribed.
   */
  public start(): void {
    const subscriptions = [
      (): (() => void) => this.#tabs.onUpdated((_id, change) => this.#updated(change)),
      (): (() => void) => this.#tabs.onActivated(() => this.#onChange()),
      (): (() => void) => this.#tabs.onRemoved(() => this.#onChange()),
      (): (() => void) => this.#tabs.onCreated(() => this.#onChange()),
    ];
    let missing = false;
    for (const subscribe of subscriptions) {
      try {
        this.#unsubscribe.push(subscribe());
      } catch {
        missing = true;
      }
    }
    if (missing) {
      this.#logger.warn('A tab event is missing: dots may lag behind the tabs');
    }
  }

  /**
   * Removes every listener.
   */
  public stop(): void {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
  }

  #updated(change: chrome.tabs.OnUpdatedInfo): void {
    if (CHANGES_THAT_MATTER.some((key) => key in change)) {
      this.#onChange();
    }
  }
}
