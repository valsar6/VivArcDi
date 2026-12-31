import { answerOf } from "./BrowserPageTools.js";
const BLOCKING_GROUP = "ad_blocking";
const ANY_SECONDARY_ORIGIN = "*";
const DEFAULT_PORTS = { "http:": "80", "https:": "443" };
const SETTINGS_PAGE = "components/settings/settings.html";
const SITE_DATA_TYPES = {
  cookies: true,
  localStorage: true,
  indexedDB: true,
  cacheStorage: true,
  serviceWorkers: true,
  fileSystems: true,
  webSQL: true
};
class BrowserSiteSettings {
  #chrome;
  #vivaldi;
  /**
   * The settings of a site: `vivaldi.sitePermissions`, `vivaldi.contentBlocking` and the defaults of
   * `chrome.contentSettings`, which is only read. An `origin` argument may come without a port: the
   * default port of `http` and `https` is added, as Vivaldi does.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi, vivaldiApi) {
    this.#chrome = chromeApi;
    this.#vivaldi = vivaldiApi;
  }
  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The site settings of the running window, with the global `vivaldi` object.
   */
  static fromGlobals(chromeApi) {
    const { vivaldi } = globalThis;
    return new BrowserSiteSettings(chromeApi, vivaldi);
  }
  /**
   * @returns Whether the permissions, the blocking levels and the defaults can all be reached.
   */
  available() {
    return this.#vivaldi?.sitePermissions !== void 0 && this.#vivaldi.contentBlocking !== void 0 && this.#chrome?.contentSettings !== void 0;
  }
  /**
   * @param origin The origin of the site.
   * @returns Every exception stored for it, of any permission.
   * @throws {Error} When the api is not available or reports an error.
   */
  overrides(origin) {
    return this.#answer((callback) => this.#permissions().getOverridesForSite(this.#withPort(origin), callback));
  }
  /**
   * @param permission The permission.
   * @param url The address of the page.
   * @returns The value `chrome.contentSettings` gives for that page.
   * @throws {Error} When the api is not available or reports an error.
   */
  async defaultSetting(permission, url) {
    const result = await this.#answer((callback) => {
      const setting = this.#chrome?.contentSettings?.[permission];
      if (setting === void 0) {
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
  setPermission(origin, permission, setting) {
    return this.#answer((callback) => {
      this.#permissions().setSitePermission(this.#withPort(origin), ANY_SECONDARY_ORIGIN, permission, setting, callback);
    });
  }
  /**
   * @param url The address of the page.
   * @returns The blocking level in force there, one entry per group.
   * @throws {Error} When the api is not available or reports an error.
   */
  blockingCategories(url) {
    return this.#answer((callback) => this.#blocking().getEffectiveBlockingCategories(url, callback));
  }
  /** @returns Every domain that has an ad blocking level of its own. */
  blockingExceptions() {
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
  setBlocking(domain, choice) {
    return this.#answer((callback) => this.#blocking().overrideBlockingCategoryForDomain(BLOCKING_GROUP, domain, choice, callback));
  }
  /**
   * Removes the blocking level of a domain, so the global one applies again.
   *
   * @param domain The hostname.
   * @returns Whether Vivaldi stored the change.
   */
  removeBlocking(domain) {
    return this.#answer((callback) => this.#blocking().overrideBlockingCategoryForDomain(BLOCKING_GROUP, domain, callback));
  }
  /**
   * @param tabId Tab id.
   * @returns How safe the connection of the tab is.
   * @throws {Error} When the api is not available or reports an error.
   */
  securityInfo(tabId) {
    return this.#answer((callback) => this.#permissions().getSecurityInfo(tabId, callback));
  }
  /**
   * Opens Vivaldi's dialog of the cookies and site data of a tab. A refusal of the api is logged.
   *
   * @param tabId Tab id.
   * @throws {Error} When the api is not available.
   */
  showSiteData(tabId) {
    return this.#answer((callback) => this.#permissions().showSiteDataDialog(tabId, callback));
  }
  /**
   * @param tabId Tab id.
   * @returns The cookies and storages a site has on the device.
   * @throws {Error} When the api is not available or reports an error.
   */
  siteData(tabId) {
    return this.#answer((callback) => {
      const api = this.#permissions();
      const read = api.getSiteData;
      if (read === void 0) {
        throw new Error("vivaldi.sitePermissions.getSiteData is not available");
      }
      read.call(api, tabId, callback);
    });
  }
  /** @returns Whether the cookies and site data of a site can be cleared. */
  canClearSiteData() {
    return typeof this.#chrome?.browsingData?.remove === "function";
  }
  /**
   * Clears the cookies and site data of an origin, and of no other origin.
   *
   * @param origin The origin of the page, as `URL.origin` gives it.
   * @throws {Error} When the api is not available or reports an error.
   */
  clearSiteData(origin) {
    return this.#answer((callback) => this.#browsingData().remove({ origins: [origin] }, SITE_DATA_TYPES, callback));
  }
  /**
   * @param origin The origin of the site.
   * @returns The address of Vivaldi's settings page of that site.
   * @throws {Error} When `chrome.runtime.getURL` is not available.
   */
  siteSettingsUrl(origin) {
    const runtime = this.#chrome?.runtime;
    if (runtime?.getURL === void 0) {
      throw new Error("chrome.runtime.getURL is not available");
    }
    return `${runtime.getURL(SETTINGS_PAGE)}?path=privacy&site=${this.#withPort(origin)}`;
  }
  #withPort(origin) {
    const { protocol, hostname, port } = new URL(origin);
    const explicit = port === "" ? DEFAULT_PORTS[protocol] : port;
    return explicit === void 0 ? origin : `${protocol}//${hostname}:${explicit}`;
  }
  #answer(call) {
    return answerOf(this.#chrome?.runtime, call);
  }
  #permissions() {
    const api = this.#vivaldi?.sitePermissions;
    if (api === void 0) {
      throw new Error("vivaldi.sitePermissions is not available");
    }
    return api;
  }
  #blocking() {
    const api = this.#vivaldi?.contentBlocking;
    if (api === void 0) {
      throw new Error("vivaldi.contentBlocking is not available");
    }
    return api;
  }
  #browsingData() {
    const api = this.#chrome?.browsingData;
    if (typeof api?.remove !== "function") {
      throw new Error("chrome.browsingData.remove is not available");
    }
    return api;
  }
}
export {
  BrowserSiteSettings
};
