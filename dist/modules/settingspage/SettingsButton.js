import { KeptElement } from "../../core/dom/KeptElement.js";
import { CARET_MARK, NEUTRAL_MARK } from "./SettingsButtonIcons.js";
import { WAVES_SERVICE_KEY } from "./WavesBridge.js";
import { WavePicker } from "./WavePicker.js";
const SETTINGS_BUTTON_ATTRIBUTE = "data-vivarcdi-settings-button";
const SETTINGS_OPEN_ATTRIBUTE = "data-vivarcdi-settings-open";
const SETTINGS_CARET_ATTRIBUTE = "data-vivarcdi-settings-caret";
const SETTINGS_ICON_ATTRIBUTE = "data-vivarcdi-settings-icon";
const SETTINGS_REASON_ATTRIBUTE = "data-vivarcdi-settings-reason";
const WAVE_ICON_ATTRIBUTE = "data-vivarcdi-wave-icon";
const WAVES_STATE_ATTRIBUTE = "data-vivarcdi-waves";
const NEUTRAL_WAVE = "neutral";
const WAVES_UNAVAILABLE_TEXT = "Toolbar waves are unavailable.";
const WAVES_REASON_ID = "vivarcdi-settings-waves-reason";
const MISSING_PANEL_WARNING = 'the settings button is off: the selector catalog has no "panelBar"';
const SETTINGS_LABEL = "VivArcDi Settings";
const CARET_LABEL = "Choose a toolbar wave";
const PANEL_BAR = "panelBar";
const BROWSER = "browser";
const UNAVAILABLE = "unavailable";
class SettingsButton {
  #deps;
  #service;
  #icon = null;
  #picker = null;
  #kept = null;
  #unfollow = null;
  /**
   * The VivArcDi Settings call to action at the end of the panel bar: a button that opens the page
   * and, while the waves service is published, a caret that opens the wave picker.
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
    this.#service = this.#readService();
    const container = this.#build();
    this.#keep(container);
    this.#showWave(this.#service?.current() ?? null);
    this.#unfollow = this.#service?.onChange((current) => this.#showWave(current)) ?? null;
    return true;
  }
  /** Removes the button and stops following the waves service. */
  stop() {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#picker?.stop();
    this.#picker = null;
    this.#kept?.stop();
    this.#kept = null;
    this.#icon = null;
    this.#service = void 0;
  }
  #readService() {
    const read = this.#deps.waves;
    return read === void 0 ? Reflect.get(globalThis, WAVES_SERVICE_KEY) : read();
  }
  #build() {
    const container = this.#deps.document.createElement("div");
    container.setAttribute(SETTINGS_BUTTON_ATTRIBUTE, "");
    const button = this.#openButton();
    container.append(button);
    if (this.#service === void 0) {
      this.#markUnavailable(container, button);
    } else {
      this.#addPicker(container, button);
    }
    return container;
  }
  #openButton() {
    const button = this.#deps.document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(SETTINGS_OPEN_ATTRIBUTE, "");
    button.setAttribute("aria-label", SETTINGS_LABEL);
    button.setAttribute("title", SETTINGS_LABEL);
    button.addEventListener("click", () => this.#open());
    button.addEventListener("keydown", (keydown) => this.#onKey(keydown));
    const icon = this.#deps.document.createElement("span");
    icon.setAttribute(SETTINGS_ICON_ATTRIBUTE, "");
    icon.setAttribute(WAVE_ICON_ATTRIBUTE, NEUTRAL_WAVE);
    icon.innerHTML = NEUTRAL_MARK;
    button.append(icon);
    this.#icon = icon;
    return button;
  }
  #addPicker(container, anchor) {
    const service = this.#service;
    const document = this.#deps.document;
    if (service === void 0) {
      return;
    }
    const caret = document.createElement("button");
    caret.setAttribute("type", "button");
    caret.setAttribute("aria-label", CARET_LABEL);
    caret.setAttribute("title", CARET_LABEL);
    caret.setAttribute("aria-haspopup", "dialog");
    caret.setAttribute("aria-expanded", "false");
    caret.setAttribute(SETTINGS_CARET_ATTRIBUTE, "");
    caret.innerHTML = CARET_MARK;
    container.append(caret);
    this.#picker = new WavePicker({
      document,
      service,
      anchor,
      caret,
      host: this.#deps.popoverHost ?? (() => document.body),
      openSettings: () => this.#open(),
      logger: this.#deps.logger
    });
    caret.addEventListener("click", () => this.#picker?.toggle());
  }
  #markUnavailable(container, anchor) {
    const document = this.#deps.document;
    container.setAttribute(WAVES_STATE_ATTRIBUTE, UNAVAILABLE);
    const reason = document.createElement("span");
    reason.setAttribute("id", WAVES_REASON_ID);
    reason.setAttribute(SETTINGS_REASON_ATTRIBUTE, "");
    reason.textContent = WAVES_UNAVAILABLE_TEXT;
    container.append(reason);
    anchor.setAttribute("aria-describedby", WAVES_REASON_ID);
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
  #showWave(current) {
    const wave = this.#service?.waves.find((candidate) => candidate.id === current);
    const icon = this.#icon;
    if (icon !== null) {
      icon.innerHTML = wave?.icon ?? NEUTRAL_MARK;
      icon.setAttribute(WAVE_ICON_ATTRIBUTE, wave?.id ?? NEUTRAL_WAVE);
    }
    this.#picker?.setCurrent(current);
  }
  #onKey(keydown) {
    if (keydown.key !== "Enter" && keydown.key !== " ") {
      return;
    }
    keydown.preventDefault();
    this.#open();
  }
  #open() {
    void this.#deps.opener.open();
  }
}
export {
  MISSING_PANEL_WARNING,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_OPEN_ATTRIBUTE,
  SETTINGS_REASON_ATTRIBUTE,
  SettingsButton,
  WAVES_REASON_ID,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE
};
