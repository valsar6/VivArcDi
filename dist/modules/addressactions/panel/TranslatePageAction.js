import { setPanelDisabled } from "./PanelMenu.js";
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
const MISSING_API = "vivaldi.tabsPrivate.translatePage";
class TranslatedTabs {
  #pageTools;
  #tabs;
  #logger;
  #ids = /* @__PURE__ */ new Set();
  #stops = [];
  /**
   * @param pageTools Announces the translations and their failures.
   * @param tabs Announces the navigations, which end a translation.
   * @param logger Receives the failures.
   */
  constructor(pageTools, tabs, logger) {
    this.#pageTools = pageTools;
    this.#tabs = tabs;
    this.#logger = logger;
  }
  /**
   * Starts following the translations and the navigations.
   */
  start() {
    this.#stops = [
      this.#pageTools.onTranslationChanged((tabId, translated, error) => this.#note(tabId, translated, error)),
      this.#tabs.onUpdated((tabId, change) => {
        if (change.url !== void 0) this.#ids.delete(tabId);
      })
    ];
  }
  /**
   * Removes the listeners and forgets the tabs.
   */
  stop() {
    this.#stops.forEach((stop) => stop());
    this.#stops = [];
    this.#ids.clear();
  }
  /**
   * @param tabId Tab id.
   * @returns Whether the tab is translated.
   */
  has(tabId) {
    return this.#ids.has(tabId);
  }
  #note(tabId, translated, error) {
    if (error !== void 0) this.#logger.error(PANEL_LOGS.translationError(error));
    if (translated) {
      this.#ids.add(tabId);
    } else {
      this.#ids.delete(tabId);
    }
  }
}
class TranslatePageAction {
  id = "translate";
  #parts;
  #button = null;
  /**
   * Translates the page into the language of the interface, or shows the original of a translated one.
   *
   * @param parts The page tools and the translated tabs.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * @param tab The tab of the panel.
   * @returns `Show original` for a translated tab, `Translate` otherwise.
   */
  label(tab) {
    return this.#isTranslated(tab) ? PANEL_TEXTS.showOriginal : PANEL_TEXTS.translate;
  }
  /**
   * @returns Why no page can be translated, or null.
   */
  unavailable() {
    return this.#parts.pageTools.canTranslate() ? null : { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
  }
  /**
   * @param place The button, turned off when Vivaldi refuses.
   */
  mount({ button }) {
    this.#button = button;
  }
  /**
   * @param tab The tab of the panel.
   * @returns `close` when Vivaldi took the request, `stay` with the button off otherwise. Never rejects.
   */
  async run(tab) {
    if (tab.id === void 0) return "stay";
    try {
      if (await this.#toggle(tab, tab.id)) return "close";
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.translationError(error.message));
    }
    if (this.#button !== null) setPanelDisabled(this.#button, PANEL_REASONS.translationRefused);
    return "stay";
  }
  async #toggle(tab, tabId) {
    const { pageTools } = this.#parts;
    if (this.#isTranslated(tab)) return pageTools.revertTranslation(tabId);
    const source = await pageTools.sourceLanguage(tabId);
    return pageTools.translate(tabId, source, pageTools.interfaceLanguage());
  }
  #isTranslated({ id }) {
    return id !== void 0 && this.#parts.translated.has(id);
  }
}
export {
  TranslatePageAction,
  TranslatedTabs
};
