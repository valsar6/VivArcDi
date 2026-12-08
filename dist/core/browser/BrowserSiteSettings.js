import { answerOf } from "./BrowserPageTools.js";
const BLOCKING_GROUP = "ad_blocking";
const ANY_SECONDARY_ORIGIN = "*";
const DEFAULT_PORTS = { "http:": "80", "https:": "443" };
const SETTINGS_PAGE = "components/settings/settings.html";
class BrowserSiteSettings {
  #chrome;
  #vivaldi;
  #logger;
  /**
   * The settings of a site: `vivaldi.sitePermissions`, `vivaldi.contentBlocking` and the defaults of
   * `chrome.contentSettings`, which is only read. An `origin` argument may come without a port: the
   * default port of `http` and `https` is added, as Vivaldi does.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   * @param logger Logger for the writes that have no result to reject.
   */
  constructor(chromeApi, vivaldiApi, logger) {
    this.#chrome = chromeApi;
    this.#vivaldi = vivaldiApi;
    this.#logger = logger;
  }
  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param logger Logger for the writes that have no result to reject.
   * @returns The site settings of the running window, with the global `vivaldi` object.
   */
  static fromGlobals(chromeApi, logger) {
    const { vivaldi } = globalThis;
    return new BrowserSiteSettings(chromeApi, vivaldi, logger);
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
    const site = this.#withPort(origin);
    this.#permissions().setSitePermission(site, ANY_SECONDARY_ORIGIN, permission, setting, () => this.#report(`could not change the setting ${permission}`));
  }
  /**
   * @param url The address of the page.
   * @returns The blocking level in force there, one entry per group.
   * @throws {Error} When the api is not available or reports an error.
   */
  blockingCategories(url) {
    return this.#answer((callback) => this.#blocking().getEffectiveBlockingCategories(url, callback));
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
    this.#permissions().showSiteDataDialog(tabId, () => this.#report("could not show the site data"));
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
  #report(failure) {
    const message = this.#chrome?.runtime?.lastError?.message;
    if (message !== void 0) {
      this.#logger.warn(failure, message);
    }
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
}
export {
  BrowserSiteSettings
};
