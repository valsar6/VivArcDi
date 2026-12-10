import { PanelIcons } from "./PanelIcons.js";
import { panelButton } from "./PanelMenu.js";
import { PANEL_ITEMS, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
import { webPageOf } from "./SiteSettingsRows.js";
const PANEL_FOOTER_ATTRIBUTE = "data-vivarcdi-panel-footer";
const CONNECTION_ATTRIBUTE = "data-vivarcdi-connection";
const MORE_ATTRIBUTE = "data-vivarcdi-more";
const item = (id, run) => {
  const shown = { id, label: PANEL_ITEMS[id] };
  return run === null ? { ...shown, run: () => void 0, disabledReason: PANEL_REASONS.noOrigin } : { ...shown, run };
};
class PanelFooter {
  #host;
  #parts;
  #stopped = false;
  #tab = null;
  /**
   * The footer of the panel: the connection state of the page and the More menu with the site data and
   * the settings of the site.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
  }
  /**
   * Draws the More button at once, and the connection state when it is read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const { document } = this.#host;
    const bar = document.createElement("div");
    bar.setAttribute(PANEL_FOOTER_ATTRIBUTE, "");
    const pill = document.createElement("span");
    pill.setAttribute(CONNECTION_ATTRIBUTE, "");
    pill.toggleAttribute("hidden", true);
    const lock = document.createElement("span");
    lock.innerHTML = PanelIcons.lock;
    const state = document.createElement("span");
    pill.append(lock, state);
    bar.append(pill, this.#moreButton(bar));
    slot.append(bar);
    void this.#fill(pill, state);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
  }
  #moreButton(bar) {
    const { document, menu } = this.#host;
    const more = panelButton(document, PANEL_TEXTS.more, () => {
      if (this.#tab === null) return;
      menu.toggle({ kind: "more", opener: more, within: bar, items: this.#items(this.#tab.read) });
    });
    more.setAttribute(MORE_ATTRIBUTE, "");
    more.setAttribute("title", PANEL_TEXTS.more);
    more.setAttribute("aria-expanded", "false");
    more.innerHTML = PanelIcons.more;
    return more;
  }
  async #fill(pill, state) {
    const tab = await this.#host.tab().catch(() => void 0);
    if (this.#stopped) return;
    this.#tab = { read: tab };
    try {
      const text = await this.#connection(tab);
      if (this.#stopped || text === null) return;
      state.textContent = text;
      pill.toggleAttribute("hidden", false);
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.settingFailed("read", "connection"), error);
    }
  }
  async #connection(tab) {
    const page = webPageOf(tab);
    if (page !== null) {
      const { isSecure } = await this.#parts.siteSettings.securityInfo(page.tabId);
      return isSecure ? PANEL_TEXTS.secure : PANEL_TEXTS.notSecure;
    }
    const url = tab?.url ?? "";
    return URL.canParse(url) ? new URL(url).protocol.slice(0, -1) : null;
  }
  #items(tab) {
    const tabId = tab?.id;
    const page = webPageOf(tab);
    return [
      item("site-data", tabId === void 0 ? null : () => this.#showSiteData(tabId)),
      item("all-settings", page === null ? null : () => void this.#openSettings(page.origin))
    ];
  }
  #showSiteData(tabId) {
    this.#host.menu.close();
    try {
      this.#parts.siteSettings.showSiteData(tabId);
    } catch (error) {
      this.#parts.logger.error("could not show the site data", error);
    }
  }
  async #openSettings(origin) {
    const { siteSettings, tabs, logger } = this.#parts;
    this.#host.menu.close();
    try {
      await tabs.create({ url: siteSettings.siteSettingsUrl(origin) });
    } catch (error) {
      logger.error("could not open the site settings", error);
    }
  }
}
export {
  PANEL_FOOTER_ATTRIBUTE,
  PanelFooter
};
