import { AddressIcons } from "./AddressIcons.js";
import { nativeClick } from "./NativeClick.js";
import { PANEL_LOGS, PANEL_TEXTS } from "./panel/PanelTexts.js";
class TranslateAction {
  id = "translate";
  icon = AddressIcons.translate;
  needsAddress = false;
  #parts;
  /**
   * @param parts The active tab, the page tools, the translated tabs and Vivaldi's Translate button.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  get label() {
    return this.#translated() ? PANEL_TEXTS.showOriginal : PANEL_TEXTS.translate;
  }
  get attributes() {
    return this.#translated() ? { "aria-pressed": "true" } : void 0;
  }
  async run() {
    const tab = this.#parts.activeTab();
    if (tab?.id === void 0) return;
    if (this.#parts.translated.has(tab.id)) {
      this.#parts.closeAddress();
      try {
        await this.#parts.pageTools.revertTranslation(tab.id);
      } catch (error) {
        this.#parts.logger.error(PANEL_LOGS.revertError(error.message));
      }
      return;
    }
    const native = this.#parts.translateButton();
    if (native === null) return;
    this.#parts.closeAddress();
    nativeClick(native);
  }
  #translated() {
    const id = this.#parts.activeTab()?.id;
    return id !== void 0 && this.#parts.translated.has(id);
  }
}
export {
  TranslateAction
};
