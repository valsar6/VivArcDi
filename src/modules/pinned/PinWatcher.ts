import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { Logger } from '../../core/support/Logger.js';
import { SavedAddresses } from './SavedAddresses.js';

export type PinWatcherTabs = Pick<BrowserTabs, 'query' | 'onUpdated' | 'ownWindowId'>;

export class PinWatcher {
  #tabs: PinWatcherTabs;
  #addresses: Pick<SavedAddresses, 'save' | 'forget'>;
  #logger: Logger;
  #unsubscribe: (() => void) | null = null;
  #windowId: number | null = null;

  /**
   * Gives pinned tabs their own page: the page they show when they are pinned, when the
   * module first sees them pinned, or, for a pinned tab that has none yet, the first web page that
   * finishes loading. Unpinning forgets it.
   *
   * @param tabs Tabs API.
   * @param addresses Where own pages are kept.
   * @param logger Reports failures.
   */
  constructor(tabs: PinWatcherTabs, addresses: Pick<SavedAddresses, 'save' | 'forget'>, logger: Logger) {
    this.#tabs = tabs;
    this.#addresses = addresses;
    this.#logger = logger;
  }

  /**
   * Saves the own page of the pinned tabs of this window that have none and starts following pins.
   */
  public async start(): Promise<void> {
    this.#windowId = await this.#tabs.ownWindowId();
    this.#unsubscribe = this.#tabs.onUpdated((tabId, change, tab) => void this.#follow(tabId, change, tab));
    const pinned = await this.#tabs.query({ pinned: true, currentWindow: true });
    await Promise.all(pinned.filter((tab) => SavedAddresses.needsAddress(tab)).map((tab) => this.#save(tab)));
  }

  /**
   * Stops following pins.
   */
  public stop(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = null;
  }

  async #follow(tabId: number, change: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab): Promise<void> {
    if (this.#windowId !== null && tab.windowId !== this.#windowId) {
      return;
    }
    try {
      if (change.pinned === false) {
        await this.#addresses.forget(tabId);
      } else if (this.#readyToSave(change, tab)) {
        await this.#save(tab);
      }
    } catch (error) {
      this.#logger.error(`Could not update the own page of tab ${tabId}`, error);
    }
  }

  #readyToSave(change: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab): boolean {
    return (change.pinned === true || change.status === 'complete') && SavedAddresses.needsAddress(tab);
  }

  async #save(tab: chrome.tabs.Tab): Promise<void> {
    if (tab.id !== undefined && tab.url !== undefined) {
      await this.#addresses.save(tab.id, tab.url);
    }
  }
}
