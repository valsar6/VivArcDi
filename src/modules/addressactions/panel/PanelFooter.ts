import type { BrowserSiteSettings } from '../../../core/browser/BrowserSiteSettings.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import type { PanelMenuItem } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_FAILURES, PANEL_ITEMS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';
import { SiteDataDialog } from './SiteDataDialog.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';
import { webPageOf } from './SiteSettingsRows.js';

export const PANEL_FOOTER_ATTRIBUTE = 'data-vivarcdi-panel-footer';
const MORE_ATTRIBUTE = 'data-vivarcdi-more';
const SITE_DATA_ATTRIBUTE = 'data-vivarcdi-site-data';

export interface PanelFooterParts {
  siteSettings: Pick<
    BrowserSiteSettings,
    'showSiteData' | 'siteSettingsUrl' | 'siteData' | 'clearSiteData' | 'canClearSiteData'
  >;
  tabs: Pick<BrowserTabs, 'create' | 'reload'>;
  logger: Logger;
  /** The platform of the running Vivaldi, as `navigator.platform` gives it. */
  platform: string;
}

const settingsItem = (run: (() => void) | null): PanelMenuItem => {
  const shown = { id: 'all-settings', label: PANEL_ITEMS['all-settings'] };
  return run === null
    ? { ...shown, run: (): void => undefined, disabledReason: PANEL_REASONS.noOrigin }
    : { ...shown, run };
};

export class PanelFooter implements PanelSection {
  #host: PanelHost;
  #parts: PanelFooterParts;
  #stopped = false;
  #tab: { read: chrome.tabs.Tab | undefined } | null = null;
  #dialog: SiteDataDialog | null = null;

  /**
   * The footer of the panel: Cookies and site data, and the More menu with the settings of the site.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host: PanelHost, parts: PanelFooterParts) {
    this.#host = host;
    this.#parts = parts;
  }

  /**
   * Draws both buttons at once; they work once the tab is read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    const { document } = this.#host;
    const bar = document.createElement('div');
    bar.setAttribute(PANEL_FOOTER_ATTRIBUTE, '');
    const siteData = this.#siteDataButton();
    bar.append(siteData, this.#moreButton(bar));
    slot.append(bar);
    void this.#fill(siteData, bar);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
    this.#dialog?.stop();
  }

  /**
   * Closes the site data dialog when it is open.
   *
   * @returns Whether it was open, so that the panel itself stays.
   */
  public dismissInner(): boolean {
    return this.#dialog?.dismiss() ?? false;
  }

  #siteDataButton(): HTMLElement {
    const button = panelButton(this.#host.document, PANEL_TEXTS.siteData, () => {
      const tab = this.#tab?.read;
      if (tab?.id === undefined) return;
      if (this.#dialog?.dismiss() === true) return;
      if (this.#isLinux()) {
        this.#openDialog(tab, button);
        return;
      }
      void this.#showSiteData(tab.id);
    });
    button.setAttribute(SITE_DATA_ATTRIBUTE, '');
    const name = this.#host.document.createElement('span');
    name.textContent = PANEL_TEXTS.siteData;
    button.innerHTML = PanelIcons.siteData;
    button.append(name);
    return button;
  }

  #isLinux(): boolean {
    return this.#parts.platform.startsWith('Linux');
  }

  #openDialog(tab: chrome.tabs.Tab, opener: HTMLElement): void {
    const page = webPageOf(tab);
    if (page === null) {
      this.#host.status.say(PANEL_REASONS.noOrigin);
      return;
    }
    this.#host.menu.close();
    this.#host.status.clear();
    this.#dialog ??= new SiteDataDialog(this.#host, {
      siteSettings: this.#parts.siteSettings,
      tabs: this.#parts.tabs,
      logger: this.#parts.logger,
      opener,
    });
    this.#dialog.open(page);
  }

  #moreButton(bar: HTMLElement): HTMLElement {
    const { document, menu } = this.#host;
    const more: HTMLElement = panelButton(document, PANEL_TEXTS.more, () => {
      if (this.#tab === null) return;
      menu.toggle({ kind: 'more', opener: more, within: bar, items: this.#items(this.#tab.read) });
    });
    more.setAttribute(MORE_ATTRIBUTE, '');
    more.setAttribute('title', PANEL_TEXTS.more);
    more.setAttribute('aria-expanded', 'false');
    more.innerHTML = PanelIcons.more;
    return more;
  }

  async #fill(siteData: HTMLElement, bar: HTMLElement): Promise<void> {
    const tab = await this.#host.tab().catch(() => undefined);
    if (this.#stopped) return;
    this.#tab = { read: tab };
    if (tab?.id !== undefined) return;
    setPanelDisabled(siteData, PANEL_REASONS.noOrigin);
    showPanelReason(siteData, PANEL_REASONS.noOrigin, bar);
  }

  #items(tab: chrome.tabs.Tab | undefined): PanelMenuItem[] {
    const page = webPageOf(tab);
    return [settingsItem(page === null ? null : (): void => void this.#openSettings(page.origin))];
  }

  async #showSiteData(tabId: number): Promise<void> {
    this.#host.menu.close();
    try {
      await this.#parts.siteSettings.showSiteData(tabId);
      this.#host.status.clear();
    } catch (error) {
      this.#parts.logger.error('could not show the site data', error);
      this.#host.status.say(PANEL_FAILURES.siteData);
    }
  }

  async #openSettings(origin: string): Promise<void> {
    const { siteSettings, tabs, logger } = this.#parts;
    this.#host.menu.close();
    try {
      await tabs.create({ url: siteSettings.siteSettingsUrl(origin) });
      this.#host.status.clear();
    } catch (error) {
      logger.error('could not open the site settings', error);
      this.#host.status.say(PANEL_FAILURES.siteSettings);
    }
  }
}
