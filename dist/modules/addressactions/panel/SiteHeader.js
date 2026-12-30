import { AddressIcons } from "../AddressIcons.js";
import { PANEL_LOGS, PANEL_TEXTS } from "./PanelTexts.js";
import { webPageOf } from "./SiteSettingsRows.js";
const LIGHTHOUSE_ATTRIBUTE = "data-vivarcdi-lighthouse";
const NAME_ATTRIBUTE = "data-vivarcdi-site-name";
const CONNECTION_ATTRIBUTE = "data-vivarcdi-connection";
const VIVALDI_SCHEMES = ["chrome", "vivaldi"];
function pageNameOf(url) {
  if (!URL.canParse(url)) return "";
  const scheme = new URL(url).protocol.slice(0, -1);
  if (VIVALDI_SCHEMES.includes(scheme)) return PANEL_TEXTS.vivaldiPage;
  return scheme === "file" ? PANEL_TEXTS.localFile : scheme;
}
class SiteHeader {
  #host;
  #parts;
  #stopped = false;
  /**
   * The top of the panel: a lighthouse, lit for a secure page, then the hostname and the state of the
   * connection in words.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site and the logger.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
  }
  /**
   * Draws the frame at once, and the site when the tab and its connection are read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const { document } = this.#host;
    const lighthouse = document.createElement("span");
    lighthouse.setAttribute(LIGHTHOUSE_ATTRIBUTE, "unlit");
    lighthouse.innerHTML = AddressIcons.unlit;
    const name = document.createElement("span");
    name.setAttribute(NAME_ATTRIBUTE, "");
    const state = document.createElement("span");
    state.setAttribute(CONNECTION_ATTRIBUTE, "");
    state.toggleAttribute("hidden", true);
    slot.append(lighthouse, name, state);
    void this.#fill(lighthouse, name, state);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
  }
  async #fill(lighthouse, name, state) {
    const site = await this.#site(await this.#host.tab().catch(() => void 0));
    if (this.#stopped) return;
    lighthouse.setAttribute(LIGHTHOUSE_ATTRIBUTE, site.light);
    lighthouse.innerHTML = site.light === "secure" ? AddressIcons.info : AddressIcons.unlit;
    name.textContent = site.name;
    state.textContent = site.state ?? "";
    state.toggleAttribute("hidden", site.state === null);
  }
  async #site(tab) {
    const page = webPageOf(tab);
    if (page === null) return { light: "unlit", name: pageNameOf(tab?.url ?? ""), state: null };
    if (this.#stopped) return { light: "unlit", name: page.hostname, state: null };
    try {
      const { isSecure } = await this.#parts.siteSettings.securityInfo(page.tabId);
      return isSecure ? { light: "secure", name: page.hostname, state: PANEL_TEXTS.secure } : { light: "insecure", name: page.hostname, state: PANEL_TEXTS.notSecure };
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.settingFailed("read", "connection"), error);
      return { light: "unlit", name: page.hostname, state: null };
    }
  }
}
export {
  SiteHeader
};
