import type { BrowserSiteSettings, SiteDataSummary } from '../../../core/browser/BrowserSiteSettings.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import { SiteDataDialogView } from './SiteDataDialogView.js';
import { PANEL_FAILURES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';
import type { PanelHost } from './SiteControlsPanel.js';
import type { WebPage } from './SiteSettingsRows.js';

const SITE_DATA_PAGE = 'vivaldi://settings/content/siteData';
const SETTINGS_FAILED = 'could not open the site settings';
const REASON_HIDDEN = '';

const EMPTY_SUMMARY: SiteDataSummary = {
  cookieCount: 0,
  storageCount: 0,
  totalSize: 0,
  thirdPartyCookiesAllowed: true,
  cookieSetting: 'allow',
};

export interface SiteDataDialogParts {
  siteSettings: Pick<BrowserSiteSettings, 'siteData' | 'clearSiteData' | 'canClearSiteData'>;
  tabs: Pick<BrowserTabs, 'reload' | 'create'>;
  logger: Logger;
  /** The button that opened the dialog, which takes the focus back when it closes. */
  opener: HTMLElement;
}

export class SiteDataDialog {
  #host: PanelHost;
  #parts: SiteDataDialogParts;
  #stopped = false;
  #view: SiteDataDialogView | null = null;
  #page: WebPage | null = null;
  #loading = false;
  #loadFailed = false;
  #clearing = false;
  #summary: SiteDataSummary | null = null;

  /**
   * The dialog of the cookies and site data of a site, drawn over the panel on Linux.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs, the logger and the button that opens the dialog.
   */
  constructor(host: PanelHost, parts: SiteDataDialogParts) {
    this.#host = host;
    this.#parts = parts;
  }

  /**
   * Draws the dialog over the panel and reads the counts of the page.
   *
   * @param page The web page whose site data is shown.
   */
  public open(page: WebPage): void {
    if (this.#stopped) return;
    this.#close();
    this.#page = page;
    this.#loading = true;
    this.#view = new SiteDataDialogView({
      host: this.#host,
      page,
      actions: {
        back: (): void => void this.dismiss(),
        clear: (): void => void this.#clearData(),
        all: (): void => void this.#openAll(),
      },
    });
    this.#view.show();
    this.#applyState();
    void this.#load(page);
  }

  /**
   * Closes the dialog and gives the focus back to the button that opened it. The focus moves before the box
   * is removed, so it never falls back to the page, whose focus closes the panel.
   *
   * @returns Whether the dialog was open.
   */
  public dismiss(): boolean {
    if (this.#view === null) return false;
    this.#parts.opener.focus();
    this.#close();
    return true;
  }

  /**
   * Removes the dialog and drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
    this.#close();
  }

  #close(): void {
    this.#view?.remove();
    this.#view = null;
    this.#page = null;
    this.#loading = false;
    this.#loadFailed = false;
    this.#clearing = false;
    this.#summary = null;
  }

  #isCurrent(page: WebPage): boolean {
    return !this.#stopped && this.#view !== null && this.#page === page;
  }

  async #load(page: WebPage): Promise<void> {
    try {
      const summary = await this.#parts.siteSettings.siteData(page.tabId);
      if (!this.#isCurrent(page)) return;
      this.#summary = summary;
      this.#loading = false;
      this.#view?.setCounts(summary.cookieCount, summary.storageCount);
      this.#applyState();
    } catch (error) {
      this.#loadFailedFor(page, error);
    }
  }

  #loadFailedFor(page: WebPage, error: unknown): void {
    if (!this.#isCurrent(page)) return;
    this.#loading = false;
    this.#loadFailed = true;
    this.#parts.logger.error(PANEL_LOGS.siteDataRead, error);
    this.#view?.setStatus(PANEL_FAILURES.siteDataRead, 'failed');
    this.#applyState();
  }

  #offReason(): string | null {
    if (!this.#parts.siteSettings.canClearSiteData()) return PANEL_REASONS.noApi;
    if (this.#loading) return PANEL_REASONS.siteDataReading;
    if (this.#clearing) return REASON_HIDDEN;
    if (this.#loadFailed) return PANEL_FAILURES.siteDataRead;
    if (this.#isEmpty()) return PANEL_REASONS.siteDataEmpty;
    return null;
  }

  #isEmpty(): boolean {
    const summary = this.#summary;
    return summary === null || (summary.cookieCount === 0 && summary.storageCount === 0);
  }

  #applyState(): void {
    const label = this.#clearing ? PANEL_TEXTS.clearing : PANEL_TEXTS.clearSiteData;
    this.#view?.setClear(label, this.#offReason());
  }

  #canClear(): boolean {
    if (this.#view === null || this.#clearing || this.#loading || this.#loadFailed) return false;
    const summary = this.#summary;
    return summary !== null && (summary.cookieCount > 0 || summary.storageCount > 0);
  }

  async #clearData(): Promise<void> {
    const page = this.#page;
    if (page === null || !this.#canClear()) return;
    this.#clearing = true;
    this.#view?.setStatus('', null);
    this.#applyState();
    try {
      await this.#parts.siteSettings.clearSiteData(page.origin);
    } catch (error) {
      this.#clearFailed(page, error);
      return;
    }
    if (!this.#isCurrent(page)) return;
    await this.#cleared(page);
  }

  #clearFailed(page: WebPage, error: unknown): void {
    if (!this.#isCurrent(page)) return;
    this.#clearing = false;
    this.#parts.logger.error(PANEL_LOGS.siteDataClear, error);
    this.#view?.setStatus(PANEL_FAILURES.siteDataClear, 'failed');
    this.#applyState();
  }

  async #cleared(page: WebPage): Promise<void> {
    this.#clearing = false;
    this.#summary = { ...(this.#summary ?? EMPTY_SUMMARY), cookieCount: 0, storageCount: 0 };
    this.#view?.setCounts(0, 0);
    this.#view?.setStatus(PANEL_TEXTS.siteDataCleared, 'cleared');
    this.#applyState();
    try {
      await this.#parts.tabs.reload(page.tabId);
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.siteDataReload, error);
    }
    if (this.#isCurrent(page)) this.#view?.focusBack();
  }

  async #openAll(): Promise<void> {
    try {
      await this.#parts.tabs.create({ url: SITE_DATA_PAGE });
    } catch (error) {
      this.#parts.logger.error(SETTINGS_FAILED, error);
      if (this.#stopped || this.#view === null) return;
      this.#view.setStatus(PANEL_FAILURES.siteSettings, 'failed');
    }
  }
}
