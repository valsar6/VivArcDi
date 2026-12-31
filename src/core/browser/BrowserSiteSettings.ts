import { answerOf } from './BrowserPageTools.js';
import type { LastErrorHost } from './BrowserPageTools.js';

const BLOCKING_GROUP = 'ad_blocking';
const ANY_SECONDARY_ORIGIN = '*';
const DEFAULT_PORTS: Readonly<Record<string, string>> = { 'http:': '80', 'https:': '443' };
const SETTINGS_PAGE = 'components/settings/settings.html';
const SITE_DATA_TYPES: Readonly<Record<string, boolean>> = {
  cookies: true,
  localStorage: true,
  indexedDB: true,
  cacheStorage: true,
  serviceWorkers: true,
  fileSystems: true,
  webSQL: true,
};

export type SitePermission = 'javascript' | 'popups' | 'sound';

export type ContentSetting = 'allow' | 'block' | 'ask' | 'sessionOnly' | 'default';

export interface SiteOverride {
  origin: string;
  secondaryOrigin?: string;
  permission: string;
  setting: ContentSetting;
}

export interface BlockingChoice {
  blocking_category?: 'ad_blocking_1' | 'ad_blocking_2' | 'ad_blocking_3';
}

export interface EffectiveBlocking {
  group: string;
  selected_category: BlockingChoice;
}

/** A domain with a blocking level of its own; its subdomains take it too. */
export interface BlockingException {
  domain: string;
  selected_category: BlockingChoice;
}

export interface SecurityInfo {
  connectionStatus: string;
  identityStatus: string;
  issuerName: string;
  isSecure: boolean;
  safeBrowsingStatus: string;
}

/** How cookies are kept for a site. */
export type CookieSetting = 'allow' | 'session_only' | 'block';

/** What a site has stored on the device, as Vivaldi summarizes it for a tab. */
export interface SiteDataSummary {
  cookieCount: number;
  storageCount: number;
  totalSize: number;
  thirdPartyCookiesAllowed: boolean;
  thirdPartyCookiesBypassActive?: boolean;
  thirdPartyCookiesBypassExpiration?: number;
  cookieSetting: CookieSetting;
}

/** The part of `chrome.browsingData` that clears the data of an origin. */
export interface BrowsingDataApi {
  remove(options: { origins: string[] }, dataToRemove: Readonly<Record<string, boolean>>, callback: () => void): void;
}

interface ReadableContentSetting {
  get(details: { primaryUrl: string }, callback: (result: { setting: ContentSetting }) => void): void;
}

export interface SiteChromeHost {
  runtime?: (LastErrorHost & { getURL?: ((path: string) => string) | undefined }) | undefined;
  contentSettings?: Partial<Record<SitePermission, ReadableContentSetting>> | undefined;
  browsingData?: BrowsingDataApi | undefined;
}

export interface SitePermissionsApi {
  getOverridesForSite(origin: string, callback: (list: SiteOverride[]) => void): void;
  setSitePermission(
    origin: string,
    secondaryOrigin: string,
    permission: SitePermission,
    setting: ContentSetting,
    callback: () => void,
  ): void;
  getSecurityInfo(tabId: number, callback: (info: SecurityInfo) => void): void;
  showSiteDataDialog(tabId: number, callback: () => void): void;
  getSiteData?: ((tabId: number, callback: (summary: SiteDataSummary) => void) => void) | undefined;
}

export interface ContentBlockingApi {
  getAllBlockingCategoryOverrides(group: string, callback: (list: BlockingException[]) => void): void;
  getEffectiveBlockingCategories(url: string, callback: (list: EffectiveBlocking[]) => void): void;
  overrideBlockingCategoryForDomain(
    group: string,
    domain: string,
    category: BlockingChoice,
    callback: (success: boolean) => void,
  ): void;
  /** Without a category the value of the domain is removed. */
  overrideBlockingCategoryForDomain(group: string, domain: string, callback: (success: boolean) => void): void;
}

export interface VivaldiSiteHost {
  sitePermissions?: SitePermissionsApi | undefined;
  contentBlocking?: ContentBlockingApi | undefined;
}

export class BrowserSiteSettings {
  #chrome: SiteChromeHost | undefined;
  #vivaldi: VivaldiSiteHost | undefined;

  /**
   * The settings of a site: `vivaldi.sitePermissions`, `vivaldi.contentBlocking` and the defaults of
   * `chrome.contentSettings`, which is only read. An `origin` argument may come without a port: the
   * default port of `http` and `https` is added, as Vivaldi does.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi: SiteChromeHost | undefined, vivaldiApi: VivaldiSiteHost | undefined) {
    this.#chrome = chromeApi;
    this.#vivaldi = vivaldiApi;
  }

  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The site settings of the running window, with the global `vivaldi` object.
   */
  public static fromGlobals(chromeApi: object | undefined): BrowserSiteSettings {
    const { vivaldi } = globalThis as { vivaldi?: VivaldiSiteHost };
    return new BrowserSiteSettings(chromeApi, vivaldi);
  }

  /**
   * @returns Whether the permissions, the blocking levels and the defaults can all be reached.
   */
  public available(): boolean {
    return (
      this.#vivaldi?.sitePermissions !== undefined &&
      this.#vivaldi.contentBlocking !== undefined &&
      this.#chrome?.contentSettings !== undefined
    );
  }

  /**
   * @param origin The origin of the site.
   * @returns Every exception stored for it, of any permission.
   * @throws {Error} When the api is not available or reports an error.
   */
  public overrides(origin: string): Promise<SiteOverride[]> {
    return this.#answer((callback) => this.#permissions().getOverridesForSite(this.#withPort(origin), callback));
  }

  /**
   * @param permission The permission.
   * @param url The address of the page.
   * @returns The value `chrome.contentSettings` gives for that page.
   * @throws {Error} When the api is not available or reports an error.
   */
  public async defaultSetting(permission: SitePermission, url: string): Promise<ContentSetting> {
    const result = await this.#answer<{ setting: ContentSetting }>((callback) => {
      const setting = this.#chrome?.contentSettings?.[permission];
      if (setting === undefined) {
        throw new Error(`chrome.contentSettings.${permission} is not available`);
      }
      setting.get({ primaryUrl: url }, callback);
    });
    return result.setting;
  }

  /**
   * Stores an exception for a site. A refusal of the api is logged.
   *
   * @param origin The origin of the site.
   * @param permission The permission.
   * @param setting The new value.
   * @throws {Error} When the api is not available.
   */
  public setPermission(origin: string, permission: SitePermission, setting: ContentSetting): Promise<void> {
    return this.#answer((callback) => {
      this.#permissions().setSitePermission(this.#withPort(origin), ANY_SECONDARY_ORIGIN, permission, setting, callback);
    });
  }

  /**
   * @param url The address of the page.
   * @returns The blocking level in force there, one entry per group.
   * @throws {Error} When the api is not available or reports an error.
   */
  public blockingCategories(url: string): Promise<EffectiveBlocking[]> {
    return this.#answer((callback) => this.#blocking().getEffectiveBlockingCategories(url, callback));
  }

  /** @returns Every domain that has an ad blocking level of its own. */
  public blockingExceptions(): Promise<BlockingException[]> {
    return this.#answer((callback) => this.#blocking().getAllBlockingCategoryOverrides(BLOCKING_GROUP, callback));
  }

  /**
   * Stores the ad and tracker blocking level of a domain.
   *
   * @param domain The host name of the site.
   * @param choice The level; an empty object turns blocking off.
   * @returns Whether Vivaldi stored it.
   * @throws {Error} When the api is not available or reports an error.
   */
  public setBlocking(domain: string, choice: BlockingChoice): Promise<boolean> {
    return this.#answer((callback) =>
      this.#blocking().overrideBlockingCategoryForDomain(BLOCKING_GROUP, domain, choice, callback));
  }

  /**
   * Removes the blocking level of a domain, so the global one applies again.
   *
   * @param domain The hostname.
   * @returns Whether Vivaldi stored the change.
   */
  public removeBlocking(domain: string): Promise<boolean> {
    return this.#answer((callback) =>
      this.#blocking().overrideBlockingCategoryForDomain(BLOCKING_GROUP, domain, callback));
  }

  /**
   * @param tabId Tab id.
   * @returns How safe the connection of the tab is.
   * @throws {Error} When the api is not available or reports an error.
   */
  public securityInfo(tabId: number): Promise<SecurityInfo> {
    return this.#answer((callback) => this.#permissions().getSecurityInfo(tabId, callback));
  }

  /**
   * Opens Vivaldi's dialog of the cookies and site data of a tab. A refusal of the api is logged.
   *
   * @param tabId Tab id.
   * @throws {Error} When the api is not available.
   */
  public showSiteData(tabId: number): Promise<void> {
    return this.#answer((callback) => this.#permissions().showSiteDataDialog(tabId, callback));
  }

  /**
   * @param tabId Tab id.
   * @returns The cookies and storages a site has on the device.
   * @throws {Error} When the api is not available or reports an error.
   */
  public siteData(tabId: number): Promise<SiteDataSummary> {
    return this.#answer((callback) => {
      const api = this.#permissions();
      const read = api.getSiteData;
      if (read === undefined) {
        throw new Error('vivaldi.sitePermissions.getSiteData is not available');
      }
      read.call(api, tabId, callback);
    });
  }

  /** @returns Whether the cookies and site data of a site can be cleared. */
  public canClearSiteData(): boolean {
    return typeof this.#chrome?.browsingData?.remove === 'function';
  }

  /**
   * Clears the cookies and site data of an origin, and of no other origin.
   *
   * @param origin The origin of the page, as `URL.origin` gives it.
   * @throws {Error} When the api is not available or reports an error.
   */
  public clearSiteData(origin: string): Promise<void> {
    return this.#answer((callback) => this.#browsingData().remove({ origins: [origin] }, SITE_DATA_TYPES, callback));
  }

  /**
   * @param origin The origin of the site.
   * @returns The address of Vivaldi's settings page of that site.
   * @throws {Error} When `chrome.runtime.getURL` is not available.
   */
  public siteSettingsUrl(origin: string): string {
    const runtime = this.#chrome?.runtime;
    if (runtime?.getURL === undefined) {
      throw new Error('chrome.runtime.getURL is not available');
    }
    return `${runtime.getURL(SETTINGS_PAGE)}?path=privacy&site=${this.#withPort(origin)}`;
  }

  #withPort(origin: string): string {
    const { protocol, hostname, port } = new URL(origin);
    const explicit = port === '' ? DEFAULT_PORTS[protocol] : port;
    return explicit === undefined ? origin : `${protocol}//${hostname}:${explicit}`;
  }

  #answer<T>(call: (callback: (value: T) => void) => void): Promise<T> {
    return answerOf(this.#chrome?.runtime, call);
  }

  #permissions(): SitePermissionsApi {
    const api = this.#vivaldi?.sitePermissions;
    if (api === undefined) {
      throw new Error('vivaldi.sitePermissions is not available');
    }
    return api;
  }

  #blocking(): ContentBlockingApi {
    const api = this.#vivaldi?.contentBlocking;
    if (api === undefined) {
      throw new Error('vivaldi.contentBlocking is not available');
    }
    return api;
  }

  #browsingData(): BrowsingDataApi {
    const api = this.#chrome?.browsingData;
    if (typeof api?.remove !== 'function') {
      throw new Error('chrome.browsingData.remove is not available');
    }
    return api;
  }
}
