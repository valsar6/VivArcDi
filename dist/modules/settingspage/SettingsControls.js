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
const LIBRARY_WAVES_REASON_ID = "vivarcdi-settings-waves-reason-library";
const SETTINGS_LABEL = "VivArcDi Settings";
const CARET_LABEL = "Choose a toolbar wave";
const UNAVAILABLE = "unavailable";
class SettingsControls {
  #deps;
  #look;
  #service;
  #icon = null;
  #picker = null;
  #unfollow = null;
  /**
   * The element of VivArcDi Settings: a button that opens the page and, while the waves service is
   * published, a caret that opens the wave picker. The panel bar and Library draw the same element
   * with their own reason and optional text.
   *
   * @param dependencies The opener, the logger and the waves service.
   * @param look What this rendering adds around the common element.
   */
  constructor(dependencies, look) {
    this.#deps = dependencies;
    this.#look = look;
  }
  /**
   * Draws the element and follows the waves service for the icon and the caret.
   *
   * @returns The element that holds the buttons and, without the service, the hidden reason.
   */
  build() {
    this.#service = this.#readService();
    const container = this.#deps.document.createElement("div");
    container.setAttribute(SETTINGS_BUTTON_ATTRIBUTE, "");
    const button = this.#openButton();
    container.append(button);
    if (this.#service === void 0) {
      this.#markUnavailable(container, button);
    } else {
      this.#addPicker(container, button);
    }
    this.#showWave(this.#service?.current() ?? null);
    this.#unfollow = this.#service?.onChange((current) => this.#showWave(current)) ?? null;
    return container;
  }
  /**
   * @param target A node that took a pointer or a key.
   * @returns Whether it belongs to the wave picker.
   */
  contains(target) {
    return this.#picker?.contains(target) ?? false;
  }
  /**
   * Stops following the waves service and closes the wave picker.
   */
  stop() {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#picker?.stop();
    this.#picker = null;
    this.#icon = null;
    this.#service = void 0;
  }
  #readService() {
    const read = this.#deps.waves;
    return read === void 0 ? Reflect.get(globalThis, WAVES_SERVICE_KEY) : read();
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
    if (this.#look.text !== void 0) {
      button.append(this.#text());
    }
    this.#icon = icon;
    return button;
  }
  #text() {
    const label = this.#deps.document.createElement("span");
    label.textContent = this.#look.text ?? "";
    return label;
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
    reason.setAttribute("id", this.#look.reasonId);
    reason.setAttribute(SETTINGS_REASON_ATTRIBUTE, "");
    reason.textContent = WAVES_UNAVAILABLE_TEXT;
    container.append(reason);
    anchor.setAttribute("aria-describedby", this.#look.reasonId);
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
    this.#look.beforeOpen?.();
    void this.#deps.opener.open();
  }
}
export {
  LIBRARY_WAVES_REASON_ID,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_LABEL,
  SETTINGS_OPEN_ATTRIBUTE,
  SETTINGS_REASON_ATTRIBUTE,
  SettingsControls,
  WAVES_REASON_ID,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE
};
