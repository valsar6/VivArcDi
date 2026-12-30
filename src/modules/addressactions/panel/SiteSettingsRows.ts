import type { BrowserSiteSettings, SiteOverride, SitePermission } from '../../../core/browser/BrowserSiteSettings.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import { BlockingSegments } from './BlockingSegments.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_FAILURES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';
import { overrideOf, PermissionSwitch } from './PermissionSwitch.js';
import { reloadBand } from './ReloadBand.js';
import type { SettingContext } from './SettingContext.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';

const RESET_ATTRIBUTE = 'data-vivarcdi-reset';
const PERMISSIONS: readonly SitePermission[] = ['javascript', 'popups', 'sound'];
const WEB_PROTOCOLS: readonly string[] = ['http:', 'https:'];

/** A tab on an `http` or `https` page. */
export interface WebPage {
  tabId: number;
  url: string;
  origin: string;
  hostname: string;
}

/**
 * @param tab A tab, or undefined when there is none.
 * @returns Its web page, or null for a tab that has no web origin.
 */
export function webPageOf(tab: chrome.tabs.Tab | undefined): WebPage | null {
  const { id, url } = tab ?? {};
  if (id === undefined || url === undefined || !URL.canParse(url)) return null;
  const { protocol, origin, hostname } = new URL(url);
  return WEB_PROTOCOLS.includes(protocol) ? { tabId: id, url, origin, hostname } : null;
}

export interface SiteSettingsRowsParts {
  siteSettings: SettingContext['siteSettings'] & Pick<BrowserSiteSettings, 'overrides'>;
  tabs: Pick<BrowserTabs, 'reload'>;
  logger: Logger;
}

/** The values the site has of its own. */
interface OwnValues {
  permissions: readonly SitePermission[];
  blocking: boolean;
}

export class SiteSettingsRows implements PanelSection {
  #host: PanelHost;
  #parts: SiteSettingsRowsParts;
  #context: SettingContext;
  #stopped = false;
  #slot: HTMLElement | null = null;
  #band: HTMLElement | null = null;
  #reset: HTMLElement | null = null;
  #switches: readonly PermissionSwitch[] = [];
  #blocking: BlockingSegments | null = null;
  #own: OwnValues = { permissions: [], blocking: false };

  /**
   * The site settings section of the panel: a switch each for JavaScript, pop-ups and sound, the four
   * levels of ad and tracker blocking, and Reset while the site has values of its own.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host: PanelHost, parts: SiteSettingsRowsParts) {
    this.#host = host;
    this.#parts = parts;
    this.#context = {
      ...parts,
      document: host.document,
      status: host.status,
      stopped: (): boolean => this.#stopped,
      changed: (page, reloaded): void => this.#changed(page, reloaded),
      reload: (page): Promise<void> => this.#reload(page),
    };
  }

  /**
   * Draws the controls at once, and their values when they are read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    this.#slot = slot;
    this.#reset = this.#resetButton();
    (slot.querySelector('h2') ?? slot).append(this.#reset);
    this.#switches = PERMISSIONS.map((permission) => new PermissionSwitch(permission, this.#context));
    this.#blocking = new BlockingSegments(this.#context);
    slot.append(...this.#switches.map((row) => row.element), this.#blocking.element);
    void this.#fill(slot);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
  }

  async #fill(slot: HTMLElement): Promise<void> {
    const page = webPageOf(await this.#host.tab().catch(() => undefined));
    if (this.#stopped) return;
    if (page === null) {
      this.#switches.forEach((row) => {
        setPanelDisabled(row.element, PANEL_REASONS.noOrigin);
        showPanelReason(row.element, PANEL_REASONS.noOrigin, slot);
      });
      this.#blocking?.turnOff(PANEL_REASONS.noOrigin, slot);
      return;
    }
    await this.#load(page);
  }

  async #load(page: WebPage): Promise<void> {
    const overrides = this.#parts.siteSettings.overrides(page.origin);
    await Promise.all([
      ...this.#switches.map((row) => row.load(page, overrides)),
      this.#blocking?.load(page),
      this.#offerReset(page, overrides),
    ]);
  }

  async #offerReset(page: WebPage, overrides: Promise<SiteOverride[]>): Promise<void> {
    const { siteSettings, logger } = this.#parts;
    try {
      const [list, exceptions] = await Promise.all([overrides, siteSettings.blockingExceptions()]);
      if (this.#stopped) return;
      this.#own = {
        permissions: PERMISSIONS.filter((permission) => overrideOf(list, permission) !== undefined),
        blocking: exceptions.some(({ domain }) => domain === page.hostname),
      };
      this.#reset?.toggleAttribute('hidden', this.#own.permissions.length === 0 && !this.#own.blocking);
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed('read', 'exceptions'), error);
    }
  }

  #changed(page: WebPage, reloaded: boolean): void {
    if (this.#stopped) return;
    if (reloaded) this.#dropBand();
    else this.#showBand(page);
    void this.#offerReset(page, this.#parts.siteSettings.overrides(page.origin));
  }

  #showBand(page: WebPage): void {
    if (this.#band !== null || this.#slot === null) return;
    this.#band = reloadBand(this.#host.document, () => {
      this.#band = null;
      void this.#reload(page);
    });
    this.#slot.append(this.#band);
  }

  #dropBand(): void {
    this.#band?.remove();
    this.#band = null;
  }

  async #reload(page: WebPage): Promise<void> {
    try {
      await this.#parts.tabs.reload(page.tabId);
    } catch (error) {
      this.#parts.logger.error('could not reload the page', error);
      this.#host.status.say(PANEL_FAILURES.reload);
    }
  }

  #resetButton(): HTMLElement {
    const reset = panelButton(this.#host.document, PANEL_TEXTS.reset, () => void this.#removeOwnValues());
    reset.setAttribute(RESET_ATTRIBUTE, '');
    reset.textContent = PANEL_TEXTS.reset;
    reset.toggleAttribute('hidden', true);
    return reset;
  }

  /** Removes what the site has of its own, and only that: the other sites keep their values. */
  async #removeOwnValues(): Promise<void> {
    const page = webPageOf(await this.#host.tab().catch(() => undefined));
    if (page === null || this.#stopped) return;
    const own = this.#own;
    this.#own = { permissions: [], blocking: false };
    if (own.permissions.length === 0 && !own.blocking) return;
    try {
      await this.#remove(page, own);
      this.#host.status.clear();
      await this.#show(page, own.blocking);
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.settingFailed('change', 'reset'), error);
      this.#host.status.say(PANEL_FAILURES.settingChange);
    }
    if (!this.#stopped) await this.#load(page);
  }

  async #remove(page: WebPage, { permissions, blocking }: OwnValues): Promise<void> {
    const { siteSettings } = this.#parts;
    await Promise.all(permissions.map((name) => siteSettings.setPermission(page.origin, name, 'default')));
    if (blocking && !(await siteSettings.removeBlocking(page.hostname))) {
      throw new Error('Vivaldi did not remove the blocking level');
    }
  }

  /** A removed blocking level reloads the page at once, as choosing one does; else the band offers it. */
  async #show(page: WebPage, blocking: boolean): Promise<void> {
    if (!blocking) {
      this.#showBand(page);
      return;
    }
    this.#dropBand();
    await this.#reload(page);
  }
}
