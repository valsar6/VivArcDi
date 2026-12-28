import { PanelIcons } from "./PanelIcons.js";
import { panelButton, setPanelDisabled } from "./PanelMenu.js";
import { BLOCKING_VALUES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS, PERMISSION_VALUES } from "./PanelTexts.js";
const ROW_ATTRIBUTE = "data-vivarcdi-setting";
const VALUE_ATTRIBUTE = "data-vivarcdi-setting-value";
const CHEVRON_ATTRIBUTE = "data-vivarcdi-setting-chevron";
const PERMISSIONS = ["javascript", "popups", "sound"];
const WEB_PROTOCOLS = ["http:", "https:"];
const BLOCKING_GROUP = "ad_blocking";
const LEVELS = ["off", "ad_blocking_1", "ad_blocking_2", "ad_blocking_3"];
const UNKNOWN_LEVEL = "Custom";
function webPageOf(tab) {
  const { id, url } = tab ?? {};
  if (id === void 0 || url === void 0 || !URL.canParse(url)) return null;
  const { protocol, origin, hostname } = new URL(url);
  return WEB_PROTOCOLS.includes(protocol) ? { tabId: id, url, origin, hostname } : null;
}
const overrideOf = (overrides, permission) => overrides.find(
  (entry) => entry.permission === permission && (entry.secondaryOrigin ?? "*") === "*" && entry.setting !== "default"
);
class SettingRow {
  element;
  #id;
  #text;
  #value = null;
  #read = null;
  #logger;
  #stopped;
  constructor(document, id, logger, stopped) {
    this.#id = id;
    this.#logger = logger;
    this.#stopped = stopped;
    this.element = panelButton(document, PANEL_TEXTS[id], () => void this.#change());
    this.element.setAttribute(ROW_ATTRIBUTE, id);
    const icon = document.createElement("span");
    icon.innerHTML = PanelIcons[id];
    const name = document.createElement("span");
    name.textContent = PANEL_TEXTS[id];
    this.#text = document.createElement("span");
    this.#text.setAttribute(VALUE_ATTRIBUTE, "");
    const chevron = document.createElement("span");
    chevron.setAttribute(CHEVRON_ATTRIBUTE, "");
    chevron.innerHTML = PanelIcons.chevron;
    this.element.append(icon, name, this.#text, chevron);
  }
  turnOff(reason) {
    setPanelDisabled(this.element, reason);
  }
  async load(read) {
    this.#read = read;
    try {
      const value = await read();
      if (!this.#stopped()) this.#show(value);
    } catch (error) {
      this.#logger.error(PANEL_LOGS.settingFailed("read", this.#id), error);
      this.turnOff(PANEL_REASONS.noApi);
    }
  }
  #show(value) {
    this.#value = value;
    this.#text.textContent = value.text;
    this.element.setAttribute("aria-label", `${PANEL_TEXTS[this.#id]}: ${value.text}`);
  }
  async #change() {
    const value = this.#value;
    if (value === null || this.#read === null) return;
    this.#value = null;
    try {
      await value.change();
    } catch (error) {
      this.#logger.error(PANEL_LOGS.settingFailed("change", this.#id), error);
    }
    await this.load(this.#read);
  }
}
class SiteSettingsRows {
  #host;
  #parts;
  #stopped = false;
  /**
   * The site settings section of the panel: JavaScript, pop-ups, sound and the ad and tracker blocking
   * level of the site. A click on a row changes its value.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
  }
  /**
   * Draws the four rows at once, and their values when they are read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const ids = [...PERMISSIONS, "blocking"];
    const rows = ids.map(
      (id) => new SettingRow(this.#host.document, id, this.#parts.logger, () => this.#stopped)
    );
    slot.append(...rows.map((row) => row.element));
    void this.#fill(rows);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
  }
  async #fill(rows) {
    const page = webPageOf(await this.#host.tab().catch(() => void 0));
    if (this.#stopped) return;
    if (page === null) {
      rows.forEach((row) => row.turnOff(PANEL_REASONS.noOrigin));
      return;
    }
    const readers = this.#readers(page);
    rows.forEach((row, index) => {
      const read = readers[index];
      if (read !== void 0) void row.load(read);
    });
  }
  #readers(page) {
    const overrides = () => this.#parts.siteSettings.overrides(page.origin);
    const opening = overrides();
    const permissions = PERMISSIONS.map((permission) => {
      let unread = opening;
      return () => {
        const read = unread ?? overrides();
        unread = null;
        return this.#permission(page, permission, read);
      };
    });
    return [...permissions, () => this.#blocking(page)];
  }
  async #permission(page, permission, read) {
    const { siteSettings } = this.#parts;
    const setting = overrideOf(await read, permission)?.setting ?? await siteSettings.defaultSetting(permission, page.url);
    if (setting === "default") throw new Error(`${permission} has no value`);
    const next = setting === "allow" ? "block" : "allow";
    return {
      text: PERMISSION_VALUES[setting],
      change: () => siteSettings.setPermission(page.origin, permission, next)
    };
  }
  async #blocking(page) {
    const groups = await this.#parts.siteSettings.blockingCategories(page.url);
    const group = groups.find((entry) => entry.group === BLOCKING_GROUP);
    if (group === void 0) throw new Error(`no blocking group ${BLOCKING_GROUP}`);
    const category = group.selected_category.blocking_category ?? "off";
    const index = LEVELS.findIndex((level2) => level2 === category);
    const level = LEVELS[index];
    const next = LEVELS[(index + 1) % LEVELS.length] ?? "off";
    return {
      text: level === void 0 ? UNKNOWN_LEVEL : BLOCKING_VALUES[level],
      change: () => this.#setBlocking(page, level === void 0 ? "ad_blocking_1" : next)
    };
  }
  async #setBlocking(page, level) {
    const { siteSettings, tabs, logger } = this.#parts;
    const choice = level === "off" ? {} : { blocking_category: level };
    if (!await siteSettings.setBlocking(page.hostname, choice)) {
      throw new Error("Vivaldi did not store the blocking level");
    }
    try {
      await tabs.reload(page.tabId);
    } catch (error) {
      logger.error("could not reload the page", error);
    }
  }
}
export {
  SiteSettingsRows,
  webPageOf
};
