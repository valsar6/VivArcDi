import { nativeClick } from "../NativeClick.js";
import { setPanelDisabled } from "./PanelMenu.js";
import { showPanelReason } from "./PanelReason.js";
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
const MISSING_API = "vivaldi.tabsPrivate.revertTranslatePage";
const MISSING_BUTTON = "the native Translate button";
class TranslatedTabs {
  #pageTools;
  #tabs;
  #logger;
  #onChange;
  #ids = /* @__PURE__ */ new Set();
  #stops = [];
  /**
   * @param pageTools Announces the translations and their failures.
   * @param tabs Announces the navigations, which end a translation.
   * @param logger Receives the failures.
   * @param onChange Called once when a tab id is added to or removed from the set.
   */
  constructor(pageTools, tabs, logger, onChange) {
    this.#pageTools = pageTools;
    this.#tabs = tabs;
    this.#logger = logger;
    this.#onChange = onChange;
  }
  /**
   * Starts following the translations and the navigations.
   */
  start() {
    this.#stops = [
      this.#pageTools.onTranslationChanged((tabId, translated, error) => this.#note(tabId, translated, error)),
      this.#tabs.onUpdated((tabId, change) => {
        if (change.url !== void 0 && this.#ids.delete(tabId)) this.#onChange?.();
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
    let changed = false;
    if (translated && !this.#ids.has(tabId)) {
      this.#ids.add(tabId);
      changed = true;
    } else if (!translated) {
      changed = this.#ids.delete(tabId);
    }
    if (changed) this.#onChange?.();
  }
}
class TranslatePageAction {
  id = "translate";
  #parts;
  #place = null;
  /**
   * Opens Vivaldi's translate dialog, or shows the original of a translated page.
   *
   * @param parts The page tools, the translated tabs, the native button and the panel.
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
    if (!this.#parts.pageTools.canTranslate()) {
      return { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
    }
    return this.#parts.translateButton() === null ? { tooltip: PANEL_REASONS.noTranslateButton, missing: MISSING_BUTTON } : null;
  }
  /**
   * @param place The button, turned off when Vivaldi refuses.
   */
  mount(place) {
    this.#place = place;
  }
  /**
   * @param tab The tab of the panel.
   * @returns `close` when Vivaldi reverted the page, `stay` otherwise. Never rejects.
   */
  async run(tab) {
    if (tab.id === void 0) return "stay";
    if (this.#isTranslated(tab)) return this.#revert(tab.id);
    const native = this.#parts.translateButton();
    if (native === null) return "stay";
    this.#parts.close();
    nativeClick(native);
    return "stay";
  }
  async #revert(tabId) {
    try {
      if (await this.#parts.pageTools.revertTranslation(tabId)) return "close";
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.revertError(error.message));
    }
    this.#refuse();
    return "stay";
  }
  #refuse() {
    if (this.#place === null) return;
    const { button, slot } = this.#place;
    setPanelDisabled(button, PANEL_REASONS.revertRefused);
    showPanelReason(button, PANEL_REASONS.revertRefused, slot);
  }
  #isTranslated({ id }) {
    return id !== void 0 && this.#parts.translated.has(id);
  }
}
export {
  TranslatePageAction,
  TranslatedTabs
};
