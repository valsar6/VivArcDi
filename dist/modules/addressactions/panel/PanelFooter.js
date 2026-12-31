import { PanelIcons } from "./PanelIcons.js";
import { panelButton, setPanelDisabled } from "./PanelMenu.js";
import { showPanelReason } from "./PanelReason.js";
import { PANEL_FAILURES, PANEL_ITEMS, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
import { SiteDataDialog } from "./SiteDataDialog.js";
import { webPageOf } from "./SiteSettingsRows.js";
const PANEL_FOOTER_ATTRIBUTE = "data-vivarcdi-panel-footer";
const MORE_ATTRIBUTE = "data-vivarcdi-more";
const SITE_DATA_ATTRIBUTE = "data-vivarcdi-site-data";
const settingsItem = (run) => {
  const shown = { id: "all-settings", label: PANEL_ITEMS["all-settings"] };
  return run === null ? { ...shown, run: () => void 0, disabledReason: PANEL_REASONS.noOrigin } : { ...shown, run };
};
class PanelFooter {
  #host;
  #parts;
  #stopped = false;
  #tab = null;
  #dialog = null;
  /**
   * The footer of the panel: Cookies and site data, and the More menu with the settings of the site.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
  }
  /**
   * Draws both buttons at once; they work once the tab is read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const { document } = this.#host;
    const bar = document.createElement("div");
    bar.setAttribute(PANEL_FOOTER_ATTRIBUTE, "");
    const siteData = this.#siteDataButton();
    bar.append(siteData, this.#moreButton(bar));
    slot.append(bar);
    void this.#fill(siteData, bar);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
    this.#dialog?.stop();
  }
  /**
   * Closes the site data dialog when it is open.
   *
   * @returns Whether it was open, so that the panel itself stays.
   */
  dismissInner() {
    return this.#dialog?.dismiss() ?? false;
  }
  #siteDataButton() {
    const button = panelButton(this.#host.document, PANEL_TEXTS.siteData, () => {
      const tab = this.#tab?.read;
      if (tab?.id === void 0) return;
      if (this.#dialog?.dismiss() === true) return;
      if (this.#isLinux()) {
        this.#openDialog(tab, button);
        return;
      }
      void this.#showSiteData(tab.id);
    });
    button.setAttribute(SITE_DATA_ATTRIBUTE, "");
    const name = this.#host.document.createElement("span");
    name.textContent = PANEL_TEXTS.siteData;
    button.innerHTML = PanelIcons.siteData;
    button.append(name);
    return button;
  }
  #isLinux() {
    return this.#parts.platform.startsWith("Linux");
  }
  #openDialog(tab, opener) {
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
      opener
    });
    this.#dialog.open(page);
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
  async #fill(siteData, bar) {
    const tab = await this.#host.tab().catch(() => void 0);
    if (this.#stopped) return;
    this.#tab = { read: tab };
    if (tab?.id !== void 0) return;
    setPanelDisabled(siteData, PANEL_REASONS.noOrigin);
    showPanelReason(siteData, PANEL_REASONS.noOrigin, bar);
  }
  #items(tab) {
    const page = webPageOf(tab);
    return [settingsItem(page === null ? null : () => void this.#openSettings(page.origin))];
  }
  async #showSiteData(tabId) {
    this.#host.menu.close();
    try {
      await this.#parts.siteSettings.showSiteData(tabId);
      this.#host.status.clear();
    } catch (error) {
      this.#parts.logger.error("could not show the site data", error);
      this.#host.status.say(PANEL_FAILURES.siteData);
    }
  }
  async #openSettings(origin) {
    const { siteSettings, tabs, logger } = this.#parts;
    this.#host.menu.close();
    try {
      await tabs.create({ url: siteSettings.siteSettingsUrl(origin) });
      this.#host.status.clear();
    } catch (error) {
      logger.error("could not open the site settings", error);
      this.#host.status.say(PANEL_FAILURES.siteSettings);
    }
  }
}
export {
  PANEL_FOOTER_ATTRIBUTE,
  PanelFooter
};
