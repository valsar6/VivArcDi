import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';

export class AddressState {
  #tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>;
  #onChange: (hasAddress: boolean) => void;
  #unsubscribe: Array<() => void> = [];
  #last: boolean | null = null;

  /**
   * Follows whether the active tab has an address, with the rule of `UrlCopier`.
   *
   * @param tabs Reads the active tab and reports tab changes.
   * @param onChange Called when the answer changes.
   */
  constructor(tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>, onChange: (hasAddress: boolean) => void) {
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
    const has = Boolean(tab?.url || tab?.pendingUrl);
    if (has !== this.#last) {
      this.#last = has;
      this.#onChange(has);
    }
  }
}
