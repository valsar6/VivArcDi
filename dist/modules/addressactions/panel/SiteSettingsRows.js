import { BlockingSegments } from "./BlockingSegments.js";
import { panelButton, setPanelDisabled } from "./PanelMenu.js";
import { showPanelReason } from "./PanelReason.js";
import { PANEL_FAILURES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
import { overrideOf, PermissionSwitch } from "./PermissionSwitch.js";
import { reloadBand } from "./ReloadBand.js";
const RESET_ATTRIBUTE = "data-vivarcdi-reset";
const PERMISSIONS = ["javascript", "popups", "sound"];
const WEB_PROTOCOLS = ["http:", "https:"];
function webPageOf(tab) {
  const { id, url } = tab ?? {};
  if (id === void 0 || url === void 0 || !URL.canParse(url)) return null;
  const { protocol, origin, hostname } = new URL(url);
  return WEB_PROTOCOLS.includes(protocol) ? { tabId: id, url, origin, hostname } : null;
}
class SiteSettingsRows {
  #host;
  #parts;
  #context;
  #stopped = false;
  #slot = null;
  #band = null;
  #reset = null;
  #switches = [];
  #blocking = null;
  #own = { permissions: [], blocking: false };
  /**
   * The site settings section of the panel: a switch each for JavaScript, pop-ups and sound, the four
   * levels of ad and tracker blocking, and Reset while the site has values of its own.
   *
   * @param host The panel of this opening.
   * @param parts The settings of a site, the tabs and the logger.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
    this.#context = {
      ...parts,
      document: host.document,
      status: host.status,
      stopped: () => this.#stopped,
      changed: (page, reloaded) => this.#changed(page, reloaded),
      reload: (page) => this.#reload(page)
    };
  }
  /**
   * Draws the controls at once, and their values when they are read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    this.#slot = slot;
    this.#reset = this.#resetButton();
    (slot.querySelector("h2") ?? slot).append(this.#reset);
    this.#switches = PERMISSIONS.map((permission) => new PermissionSwitch(permission, this.#context));
    this.#blocking = new BlockingSegments(this.#context);
    slot.append(...this.#switches.map((row) => row.element), this.#blocking.element);
    void this.#fill(slot);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
  }
  async #fill(slot) {
    const page = webPageOf(await this.#host.tab().catch(() => void 0));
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
  async #load(page) {
    const overrides = this.#parts.siteSettings.overrides(page.origin);
    await Promise.all([
      ...this.#switches.map((row) => row.load(page, overrides)),
      this.#blocking?.load(page),
      this.#offerReset(page, overrides)
    ]);
  }
  async #offerReset(page, overrides) {
    const { siteSettings, logger } = this.#parts;
    try {
      const [list, exceptions] = await Promise.all([overrides, siteSettings.blockingExceptions()]);
      if (this.#stopped) return;
      this.#own = {
        permissions: PERMISSIONS.filter((permission) => overrideOf(list, permission) !== void 0),
        blocking: exceptions.some(({ domain }) => domain === page.hostname)
      };
      this.#reset?.toggleAttribute("hidden", this.#own.permissions.length === 0 && !this.#own.blocking);
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed("read", "exceptions"), error);
    }
  }
  #changed(page, reloaded) {
    if (this.#stopped) return;
    if (reloaded) this.#dropBand();
    else this.#showBand(page);
    void this.#offerReset(page, this.#parts.siteSettings.overrides(page.origin));
  }
  #showBand(page) {
    if (this.#band !== null || this.#slot === null) return;
    this.#band = reloadBand(this.#host.document, () => {
      this.#band = null;
      void this.#reload(page);
    });
    this.#slot.append(this.#band);
  }
  #dropBand() {
    this.#band?.remove();
    this.#band = null;
  }
  async #reload(page) {
    try {
      await this.#parts.tabs.reload(page.tabId);
    } catch (error) {
      this.#parts.logger.error("could not reload the page", error);
      this.#host.status.say(PANEL_FAILURES.reload);
    }
  }
  #resetButton() {
    const reset = panelButton(this.#host.document, PANEL_TEXTS.reset, () => void this.#removeOwnValues());
    reset.setAttribute(RESET_ATTRIBUTE, "");
    reset.textContent = PANEL_TEXTS.reset;
    reset.toggleAttribute("hidden", true);
    return reset;
  }
  /** Removes what the site has of its own, and only that: the other sites keep their values. */
  async #removeOwnValues() {
    const page = webPageOf(await this.#host.tab().catch(() => void 0));
    if (page === null || this.#stopped) return;
    const own = this.#own;
    this.#own = { permissions: [], blocking: false };
    if (own.permissions.length === 0 && !own.blocking) return;
    try {
      await this.#remove(page, own);
      this.#host.status.clear();
      await this.#show(page, own.blocking);
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.settingFailed("change", "reset"), error);
      this.#host.status.say(PANEL_FAILURES.settingChange);
    }
    if (!this.#stopped) await this.#load(page);
  }
  async #remove(page, { permissions, blocking }) {
    const { siteSettings } = this.#parts;
    await Promise.all(permissions.map((name) => siteSettings.setPermission(page.origin, name, "default")));
    if (blocking && !await siteSettings.removeBlocking(page.hostname)) {
      throw new Error("Vivaldi did not remove the blocking level");
    }
  }
  /** A removed blocking level reloads the page at once, as choosing one does; else the band offers it. */
  async #show(page, blocking) {
    if (!blocking) {
      this.#showBand(page);
      return;
    }
    this.#dropBand();
    await this.#reload(page);
  }
}
export {
  SiteSettingsRows,
  webPageOf
};
