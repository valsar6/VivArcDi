import type { BrowserSiteSettings } from '../../../core/browser/BrowserSiteSettings.js';
import type { Logger } from '../../../core/support/Logger.js';
import { AddressIcons } from '../AddressIcons.js';
import { PANEL_LOGS, PANEL_TEXTS } from './PanelTexts.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';
import { webPageOf } from './SiteSettingsRows.js';

const LIGHTHOUSE_ATTRIBUTE = 'data-vivarcdi-lighthouse';
const NAME_ATTRIBUTE = 'data-vivarcdi-site-name';
const CONNECTION_ATTRIBUTE = 'data-vivarcdi-connection';
const VIVALDI_SCHEMES: readonly string[] = ['chrome', 'vivaldi'];

export interface SiteHeaderParts {
  siteSettings: Pick<BrowserSiteSettings, 'securityInfo'>;
  logger: Logger;
}

/** What the site section says of a tab. */
interface Site {
  light: 'secure' | 'insecure' | 'unlit';
  name: string;
  state: string | null;
}

function pageNameOf(url: string): string {
  if (!URL.canParse(url)) return '';
  const scheme = new URL(url).protocol.slice(0, -1);
  if (VIVALDI_SCHEMES.includes(scheme)) return PANEL_TEXTS.vivaldiPage;
  return scheme === 'file' ? PANEL_TEXTS.localFile : scheme;
}

export class SiteHeader implements PanelSection {
  #host: PanelHost;
  #parts: SiteHeaderParts;
  #stopped = false;

  /**
   * The top of the panel: a lighthouse, lit for a secure page, then the hostname and the state of the
   * connection in words.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site and the logger.
   */
  constructor(host: PanelHost, parts: SiteHeaderParts) {
    this.#host = host;
    this.#parts = parts;
  }

  /**
   * Draws the frame at once, and the site when the tab and its connection are read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    const { document } = this.#host;
    const lighthouse = document.createElement('span');
    lighthouse.setAttribute(LIGHTHOUSE_ATTRIBUTE, 'unlit');
    lighthouse.innerHTML = AddressIcons.unlit;
    const name = document.createElement('span');
    name.setAttribute(NAME_ATTRIBUTE, '');
    const state = document.createElement('span');
    state.setAttribute(CONNECTION_ATTRIBUTE, '');
    state.toggleAttribute('hidden', true);
    slot.append(lighthouse, name, state);
    void this.#fill(lighthouse, name, state);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
  }

  async #fill(lighthouse: HTMLElement, name: HTMLElement, state: HTMLElement): Promise<void> {
    const site = await this.#site(await this.#host.tab().catch(() => undefined));
    if (this.#stopped) return;
    lighthouse.setAttribute(LIGHTHOUSE_ATTRIBUTE, site.light);
    lighthouse.innerHTML = site.light === 'secure' ? AddressIcons.info : AddressIcons.unlit;
    name.textContent = site.name;
    state.textContent = site.state ?? '';
    state.toggleAttribute('hidden', site.state === null);
  }

  async #site(tab: chrome.tabs.Tab | undefined): Promise<Site> {
    const page = webPageOf(tab);
    if (page === null) return { light: 'unlit', name: pageNameOf(tab?.url ?? ''), state: null };
    if (this.#stopped) return { light: 'unlit', name: page.hostname, state: null };
    try {
      const { isSecure } = await this.#parts.siteSettings.securityInfo(page.tabId);
      return isSecure
        ? { light: 'secure', name: page.hostname, state: PANEL_TEXTS.secure }
        : { light: 'insecure', name: page.hostname, state: PANEL_TEXTS.notSecure };
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.settingFailed('read', 'connection'), error);
      return { light: 'unlit', name: page.hostname, state: null };
    }
  }
}
