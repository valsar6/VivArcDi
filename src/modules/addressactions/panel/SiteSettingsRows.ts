import type { BrowserSiteSettings, SiteOverride, SitePermission } from '../../../core/browser/BrowserSiteSettings.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { BLOCKING_VALUES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS, PERMISSION_VALUES } from './PanelTexts.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';

const ROW_ATTRIBUTE = 'data-vivarcdi-setting';
const VALUE_ATTRIBUTE = 'data-vivarcdi-setting-value';
const CHEVRON_ATTRIBUTE = 'data-vivarcdi-setting-chevron';
const PERMISSIONS: readonly SitePermission[] = ['javascript', 'popups', 'sound'];
const WEB_PROTOCOLS: readonly string[] = ['http:', 'https:'];
const BLOCKING_GROUP = 'ad_blocking';
const LEVELS = ['off', 'ad_blocking_1', 'ad_blocking_2', 'ad_blocking_3'] as const;
const UNKNOWN_LEVEL = 'Custom';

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
  siteSettings: Pick<
    BrowserSiteSettings,
    'overrides' | 'defaultSetting' | 'setPermission' | 'blockingCategories' | 'setBlocking'
  >;
  tabs: Pick<BrowserTabs, 'reload'>;
  logger: Logger;
}

type SettingId = SitePermission | 'blocking';

interface SettingValue {
  text: string;
  change: () => void | Promise<void>;
}

type SettingReader = () => Promise<SettingValue>;

const overrideOf = (overrides: readonly SiteOverride[], permission: SitePermission): SiteOverride | undefined =>
  overrides.find(
    (entry) =>
      entry.permission === permission && (entry.secondaryOrigin ?? '*') === '*' && entry.setting !== 'default',
  );

class SettingRow {
  public readonly element: HTMLElement;
  #id: SettingId;
  #text: HTMLElement;
  #value: SettingValue | null = null;
  #read: SettingReader | null = null;
  #logger: Logger;
  #stopped: () => boolean;

  constructor(document: Document, id: SettingId, logger: Logger, stopped: () => boolean) {
    this.#id = id;
    this.#logger = logger;
    this.#stopped = stopped;
    this.element = panelButton(document, PANEL_TEXTS[id], () => void this.#change());
    this.element.setAttribute(ROW_ATTRIBUTE, id);
    const icon = document.createElement('span');
    icon.innerHTML = PanelIcons[id];
    const name = document.createElement('span');
    name.textContent = PANEL_TEXTS[id];
    this.#text = document.createElement('span');
    this.#text.setAttribute(VALUE_ATTRIBUTE, '');
    const chevron = document.createElement('span');
    chevron.setAttribute(CHEVRON_ATTRIBUTE, '');
    chevron.innerHTML = PanelIcons.chevron;
    this.element.append(icon, name, this.#text, chevron);
  }

  public turnOff(reason: string): void {
    setPanelDisabled(this.element, reason);
  }

  public async load(read: SettingReader): Promise<void> {
    this.#read = read;
    try {
      const value = await read();
      if (!this.#stopped()) this.#show(value);
    } catch (error) {
      this.#logger.error(PANEL_LOGS.settingFailed('read', this.#id), error);
      this.turnOff(PANEL_REASONS.noApi);
    }
  }

  #show(value: SettingValue): void {
    this.#value = value;
    this.#text.textContent = value.text;
    this.element.setAttribute('aria-label', `${PANEL_TEXTS[this.#id]}: ${value.text}`);
  }

  async #change(): Promise<void> {
    const value = this.#value;
    if (value === null || this.#read === null) return;
    this.#value = null;
    try {
      await value.change();
    } catch (error) {
      this.#logger.error(PANEL_LOGS.settingFailed('change', this.#id), error);
    }
    await this.load(this.#read);
  }
}

export class SiteSettingsRows implements PanelSection {
  #host: PanelHost;
  #parts: SiteSettingsRowsParts;
  #stopped = false;

  /**
   * The site settings section of the panel: JavaScript, pop-ups, sound and the ad and tracker blocking
   * level of the site. A click on a row changes its value.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host: PanelHost, parts: SiteSettingsRowsParts) {
    this.#host = host;
    this.#parts = parts;
  }

  /**
   * Draws the four rows at once, and their values when they are read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    const ids: SettingId[] = [...PERMISSIONS, 'blocking'];
    const rows = ids.map(
      (id) => new SettingRow(this.#host.document, id, this.#parts.logger, () => this.#stopped),
    );
    slot.append(...rows.map((row) => row.element));
    void this.#fill(rows);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
  }

  async #fill(rows: readonly SettingRow[]): Promise<void> {
    const page = webPageOf(await this.#host.tab().catch(() => undefined));
    if (this.#stopped) return;
    if (page === null) {
      rows.forEach((row) => row.turnOff(PANEL_REASONS.noOrigin));
      return;
    }
    const readers = this.#readers(page);
    rows.forEach((row, index) => {
      const read = readers[index];
      if (read !== undefined) void row.load(read);
    });
  }

  #readers(page: WebPage): SettingReader[] {
    const overrides = (): Promise<SiteOverride[]> => this.#parts.siteSettings.overrides(page.origin);
    const opening = overrides();
    const permissions = PERMISSIONS.map((permission): SettingReader => {
      let unread: Promise<SiteOverride[]> | null = opening;
      return (): Promise<SettingValue> => {
        const read = unread ?? overrides();
        unread = null;
        return this.#permission(page, permission, read);
      };
    });
    return [...permissions, (): Promise<SettingValue> => this.#blocking(page)];
  }

  async #permission(page: WebPage, permission: SitePermission, read: Promise<SiteOverride[]>): Promise<SettingValue> {
    const { siteSettings } = this.#parts;
    const setting =
      overrideOf(await read, permission)?.setting ?? (await siteSettings.defaultSetting(permission, page.url));
    if (setting === 'default') throw new Error(`${permission} has no value`);
    const next = setting === 'allow' ? 'block' : 'allow';
    return {
      text: PERMISSION_VALUES[setting],
      change: () => siteSettings.setPermission(page.origin, permission, next),
    };
  }

  async #blocking(page: WebPage): Promise<SettingValue> {
    const groups = await this.#parts.siteSettings.blockingCategories(page.url);
    const group = groups.find((entry) => entry.group === BLOCKING_GROUP);
    if (group === undefined) throw new Error(`no blocking group ${BLOCKING_GROUP}`);
    const category: string = group.selected_category.blocking_category ?? 'off';
    const index = LEVELS.findIndex((level) => level === category);
    const level = LEVELS[index];
    const next = LEVELS[(index + 1) % LEVELS.length] ?? 'off';
    return {
      text: level === undefined ? UNKNOWN_LEVEL : BLOCKING_VALUES[level],
      change: () => this.#setBlocking(page, level === undefined ? 'ad_blocking_1' : next),
    };
  }

  async #setBlocking(page: WebPage, level: (typeof LEVELS)[number]): Promise<void> {
    const { siteSettings, tabs, logger } = this.#parts;
    const choice = level === 'off' ? {} : { blocking_category: level };
    if (!(await siteSettings.setBlocking(page.hostname, choice))) {
      throw new Error('Vivaldi did not store the blocking level');
    }
    try {
      await tabs.reload(page.tabId);
    } catch (error) {
      logger.error('could not reload the page', error);
    }
  }
}
