import { KeptElement } from "../../core/dom/KeptElement.js";
import { WAVES_REASON_ID, SettingsControls } from "./SettingsControls.js";
import {
  LIBRARY_WAVES_REASON_ID,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_LABEL,
  SETTINGS_OPEN_ATTRIBUTE,
  SETTINGS_REASON_ATTRIBUTE,
  WAVES_REASON_ID as WAVES_REASON_ID2,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE
} from "./SettingsControls.js";
const MISSING_PANEL_WARNING = 'the settings button is off: the selector catalog has no "panelBar"';
const PANEL_BAR = "panelBar";
const BROWSER = "browser";
class SettingsButton {
  #deps;
  #controls = null;
  #kept = null;
  /**
   * The VivArcDi Settings call to action at the end of the panel bar, inside the part of the bar
   * that the single column hides.
   *
   * @param dependencies The panel bar's catalog, the opener and the waves service.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Draws the button and keeps it at the end of the panel bar.
   *
   * @returns False, after one warning, when the catalog names no panel bar.
   */
  start() {
    if (!this.#deps.selectors.has(PANEL_BAR)) {
      this.#deps.logger.warn(MISSING_PANEL_WARNING);
      return false;
    }
    this.#controls = new SettingsControls(this.#deps, { reasonId: WAVES_REASON_ID });
    this.#keep(this.#controls.build());
    return true;
  }
  /** Removes the button and stops following the waves service. */
  stop() {
    this.#controls?.stop();
    this.#controls = null;
    this.#kept?.stop();
    this.#kept = null;
  }
  #keep(container) {
    const { document, selectors, watch, timing } = this.#deps;
    this.#kept = new KeptElement(container, {
      parent: () => document.querySelector(selectors.get(PANEL_BAR)),
      root: selectors.has(BROWSER) ? document.querySelector(selectors.get(BROWSER)) ?? document : document,
      ...watch === void 0 ? {} : { watch },
      ...timing === void 0 ? {} : { timing }
    });
    this.#kept.start();
  }
}
export {
  LIBRARY_WAVES_REASON_ID,
  MISSING_PANEL_WARNING,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_LABEL,
  SETTINGS_OPEN_ATTRIBUTE,
  SETTINGS_REASON_ATTRIBUTE,
  SettingsButton,
  WAVES_REASON_ID2 as WAVES_REASON_ID,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE
};
