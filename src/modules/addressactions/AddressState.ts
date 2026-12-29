import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';

interface ActiveTabState {
  id: number | undefined;
  address: string | undefined;
}

const addressOf = (tab: chrome.tabs.Tab | undefined): string | undefined => tab?.url || tab?.pendingUrl;

const sameState = (last: ActiveTabState | null, next: ActiveTabState): boolean =>
  last !== null && last.id === next.id && last.address === next.address;

export class AddressState {
  #tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>;
  #onChange: (tab: chrome.tabs.Tab | undefined) => void;
  #unsubscribe: Array<() => void> = [];
  #last: ActiveTabState | null = null;

  /**
   * Follows the active tab's id and address, with the address rule of `UrlCopier`.
   *
   * @param tabs Reads the active tab and reports tab changes.
   * @param onChange Called when the active tab or its address changes.
   */
  constructor(
    tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>,
    onChange: (tab: chrome.tabs.Tab | undefined) => void,
  ) {
    this.#tabs = tabs;
    this.#onChange = onChange;
  }

  /**
   * Reads the active tab and refreshes on `tabs.onActivated` and on `tabs.onUpdated`. Without
   * `onActivated` it refreshes on `onUpdated` only.
   */
  public async start(): Promise<void> {
    const refresh = (): void => void this.#refresh();
    this.#unsubscribe.push(this.#tabs.onUpdated(refresh));
    try {
      this.#unsubscribe.push(this.#tabs.onActivated(refresh));
    } catch {
      this.#unsubscribe.push(() => undefined);
    }
    await this.#refresh();
  }

  /**
   * Removes the listeners.
   */
  public stop(): void {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
    this.#last = null;
  }

  async #refresh(): Promise<void> {
    const [tab] = await this.#tabs.query({ active: true, currentWindow: true });
    const next: ActiveTabState = { id: tab?.id, address: addressOf(tab) };
    if (sameState(this.#last, next)) return;
    this.#last = next;
    this.#onChange(tab);
  }
}
