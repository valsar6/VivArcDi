import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { CopyLinkAction } from '../CopyLinkAction.js';
import type { PageAction, PageActionOutcome, PageActionPlace } from './PageAction.js';
import type { PanelMenu } from './PanelMenu.js';
import type { PanelStatus } from './PanelStatus.js';
import { PANEL_FAILURES, PANEL_ITEMS, PANEL_TEXTS } from './PanelTexts.js';

const CANCELLED = 'AbortError';
const SHARE_FAILED = 'could not share the page';
const EMAIL_FAILED = 'could not open the email';

export interface SharePageActionParts {
  /** The share sheet of the system, or undefined where it has none. */
  share: ((data: ShareData) => Promise<void>) | undefined;
  menu: PanelMenu;
  copyLink: Pick<CopyLinkAction, 'run'>;
  tabs: Pick<BrowserTabs, 'create'>;
  close: () => void;
  status: PanelStatus;
  logger: Logger;
}

export class SharePageAction implements PageAction {
  public readonly id = 'share';
  #parts: SharePageActionParts;
  #place: PageActionPlace | null = null;

  /**
   * Shares the page with the system sheet, or offers to copy or email its address.
   *
   * @param parts The share sheet, the menu of the panel and what its items use.
   */
  constructor(parts: SharePageActionParts) {
    this.#parts = parts;
  }

  /**
   * @returns The name of the button.
   */
  public label(): string {
    return PANEL_TEXTS.share;
  }

  /**
   * @returns Null: without a share sheet there is the menu.
   */
  public unavailable(): null {
    return null;
  }

  /**
   * @param place Where the fallback menu opens.
   */
  public mount(place: PageActionPlace): void {
    this.#place = place;
  }

  /**
   * @param tab The tab of the panel.
   * @returns `close` once the share sheet was asked for, `stay` with the fallback menu.
   */
  public run(tab: chrome.tabs.Tab): PageActionOutcome {
    const title = tab.title ?? '';
    const url = tab.url || tab.pendingUrl || '';
    if (this.#parts.share === undefined) {
      this.#offer(title, url);
      return 'stay';
    }
    void this.#share(this.#parts.share, { title, url });
    return 'close';
  }

  async #share(share: (data: ShareData) => Promise<void>, data: ShareData): Promise<void> {
    try {
      await share(data);
    } catch (error) {
      if ((error as Error).name !== CANCELLED) this.#fail(SHARE_FAILED, PANEL_FAILURES.share, error);
    }
  }

  #offer(title: string, url: string): void {
    if (this.#place === null) return;
    const { button, slot } = this.#place;
    this.#parts.menu.toggle({
      kind: 'share',
      opener: button,
      within: slot,
      items: [
        { id: 'copy-link', label: PANEL_ITEMS['copy-link'], run: (): void => this.#copy() },
        { id: 'email', label: PANEL_ITEMS.email, run: (): void => this.#email(title, url) },
      ],
    });
  }

  #copy(): void {
    void this.#parts.copyLink.run();
    this.#parts.close();
  }

  #email(title: string, url: string): void {
    const address = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`;
    this.#parts.tabs.create({ url: address }).then(
      () => this.#parts.close(),
      (error: unknown) => this.#fail(EMAIL_FAILED, PANEL_FAILURES.email, error),
    );
  }

  #fail(log: string, said: string, error: unknown): void {
    this.#parts.logger.error(log, error);
    this.#parts.status.say(said);
  }
}
