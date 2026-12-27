import { CHECK_MARK } from "./SettingsButtonIcons.js";
import { PreviewDrawing } from "./bridge/PreviewDrawing.js";
import { CONFIRM_BUTTON, confirmTextOf } from "./bridge/WavesProtocol.js";
const WAVE_POPOVER_ATTRIBUTE = "data-vivarcdi-wave-popover";
const WAVE_ROW_ATTRIBUTE = "data-vivarcdi-wave-row";
const WAVE_ROW_ICON_ATTRIBUTE = "data-vivarcdi-wave-row-icon";
const WAVE_NAME_ATTRIBUTE = "data-vivarcdi-wave-name";
const WAVE_PREVIEW_ATTRIBUTE = "data-vivarcdi-wave-preview";
const WAVE_CHECK_ATTRIBUTE = "data-vivarcdi-wave-check";
const WAVE_STATUS_ATTRIBUTE = "data-vivarcdi-wave-status";
const WAVE_CONFIRM_ATTRIBUTE = "data-vivarcdi-wave-confirm";
const WAVE_OPEN_SETTINGS_ATTRIBUTE = "data-vivarcdi-wave-open-settings";
const TOOLBAR_WAVES = "Toolbar waves";
const OPEN_SETTINGS_TEXT = "Open VivArcDi Settings\u2026";
const WAVE_WARNING = "the wave could not be chosen";
const GAP = 8;
class WavePicker {
  #deps;
  #drawing = new PreviewDrawing();
  #popover = null;
  #status = null;
  #rows = [];
  #current;
  #focused = 0;
  #onKey = (keydown) => {
    if (keydown.key === "Escape") {
      keydown.preventDefault();
      this.close();
    } else if (keydown.key === "ArrowDown" || keydown.key === "ArrowUp") {
      keydown.preventDefault();
      this.#move(keydown.key === "ArrowDown" ? 1 : -1);
    }
  };
  #onPointer = (pointer) => {
    if (!this.contains(pointer.target)) {
      this.close();
    }
  };
  /**
   * The list of the four waves under the settings button, with the confirmation, the keyboard and
   * the placement. The button creates one and tells it the current wave.
   *
   * @param dependencies The service, the button that anchors the popover and the window around it.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#current = dependencies.service.current();
  }
  /** Opens the popover beside the button and focuses the current row, else the first. */
  open() {
    if (this.#popover !== null) return;
    const popover = this.#build();
    this.#popover = popover;
    this.#deps.host().append(popover);
    this.#place(popover);
    this.#deps.caret.setAttribute("aria-expanded", "true");
    this.#deps.document.addEventListener("keydown", this.#onKey);
    this.#deps.document.addEventListener("pointerdown", this.#onPointer);
    const index = this.#rows.findIndex((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE) === this.#current);
    this.#focusRow(index === -1 ? 0 : index);
  }
  /** Opens the popover, or closes it when it is open. */
  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
  /**
   * Closes the popover and takes away its listeners.
   *
   * @param restoreFocus Whether focus goes back to the button.
   */
  close(restoreFocus = true) {
    this.#deps.document.removeEventListener("keydown", this.#onKey);
    this.#deps.document.removeEventListener("pointerdown", this.#onPointer);
    this.#popover?.remove();
    this.#popover = null;
    this.#status = null;
    this.#rows = [];
    this.#deps.caret.setAttribute("aria-expanded", "false");
    if (restoreFocus) this.#deps.anchor.focus();
  }
  /**
   * @param current The id of the current wave, or null when none is current.
   */
  setCurrent(current) {
    this.#current = current;
    this.#rows.forEach((row) => this.#mark(row, current));
  }
  /** @returns Whether the popover is open. */
  get isOpen() {
    return this.#popover !== null;
  }
  /** Closes the popover without moving focus. */
  stop() {
    this.close(false);
  }
  #build() {
    const document = this.#deps.document;
    const popover = document.createElement("div");
    popover.setAttribute(WAVE_POPOVER_ATTRIBUTE, "");
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", TOOLBAR_WAVES);
    const group = document.createElement("div");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", TOOLBAR_WAVES);
    this.#rows = this.#deps.service.waves.map((wave) => this.#row(wave));
    group.append(...this.#rows);
    this.#status = document.createElement("p");
    this.#status.setAttribute(WAVE_STATUS_ATTRIBUTE, "");
    const footer = document.createElement("button");
    footer.setAttribute("type", "button");
    footer.setAttribute(WAVE_OPEN_SETTINGS_ATTRIBUTE, "");
    footer.textContent = OPEN_SETTINGS_TEXT;
    footer.addEventListener("click", () => {
      this.#deps.openSettings();
      this.close();
    });
    popover.append(group, this.#status, footer);
    this.#rows.forEach((row) => this.#mark(row, this.#current));
    return popover;
  }
  #row(wave) {
    const element = this.#deps.document.createElement("button");
    element.setAttribute("type", "button");
    element.setAttribute("role", "radio");
    element.setAttribute(WAVE_ROW_ATTRIBUTE, wave.id);
    element.setAttribute("tabindex", "-1");
    const icon = this.#span(WAVE_ROW_ICON_ATTRIBUTE);
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = wave.icon;
    const preview = this.#span(WAVE_PREVIEW_ATTRIBUTE);
    this.#drawing.draw(preview, wave.preview);
    element.append(icon, this.#span(WAVE_NAME_ATTRIBUTE, wave.italianName), preview);
    element.addEventListener("click", () => void this.#choose(wave));
    return element;
  }
  #mark(row, current) {
    const active = row.getAttribute(WAVE_ROW_ATTRIBUTE) === current;
    row.setAttribute("aria-checked", String(active));
    row.setAttribute("tabindex", active ? "0" : "-1");
    Array.from(row.children).find((child) => child.hasAttribute(WAVE_CHECK_ATTRIBUTE))?.remove();
    if (!active) return;
    const check = this.#span(WAVE_CHECK_ATTRIBUTE);
    check.setAttribute("aria-hidden", "true");
    check.innerHTML = CHECK_MARK;
    row.append(check);
  }
  #span(attribute, text = "") {
    const span = this.#deps.document.createElement("span");
    span.setAttribute(attribute, "");
    span.textContent = text;
    return span;
  }
  async #choose(wave) {
    if (wave.id === this.#current || !this.#deps.service.needsConfirmation(wave.id)) {
      await this.#apply(wave.id, false);
      return;
    }
    const button = this.#deps.document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(WAVE_CONFIRM_ATTRIBUTE, "");
    button.textContent = CONFIRM_BUTTON;
    button.addEventListener("click", (click) => {
      if (click.detail <= 1) void this.#apply(wave.id, true);
    });
    this.#say(confirmTextOf(wave), button);
  }
  async #apply(id, confirmed) {
    try {
      await this.#deps.service.choose(id, { confirmed });
      this.close();
    } catch (error) {
      this.#say(error instanceof Error && error.message.length > 0 ? error.message : String(error));
      this.#deps.logger.warn(WAVE_WARNING, error);
    }
  }
  /** Shows a message, with its button when it has one, and places the popover again since its height changes. */
  #say(text, ...buttons) {
    if (this.#status === null || this.#popover === null) return;
    this.#status.replaceChildren();
    this.#status.textContent = text;
    this.#status.append(...buttons);
    this.#place(this.#popover);
  }
  #move(step) {
    const count = this.#rows.length;
    if (count > 0) this.#focusRow((this.#focused + step + count) % count);
  }
  #focusRow(index) {
    const row = this.#rows[index];
    if (row === void 0) return;
    this.#focused = index;
    row.focus();
  }
  /**
   * @param target A node that took a pointer or a key.
   * @returns Whether it is the popover, its anchor or its caret.
   */
  contains(target) {
    for (let node = target; node !== null; node = node.parentElement) {
      if (node === this.#popover || node === this.#deps.caret || node === this.#deps.anchor) return true;
    }
    return false;
  }
  #place(popover) {
    const button = this.#deps.anchor.getBoundingClientRect();
    const box = popover.getBoundingClientRect();
    const width = this.#deps.document.defaultView?.innerWidth ?? 0;
    const height = this.#deps.document.defaultView?.innerHeight ?? 0;
    const right = button.right + GAP;
    const left = right + box.width <= width - GAP ? right : button.left - box.width - GAP;
    popover.style.setProperty("left", `${Math.min(Math.max(left, GAP), Math.max(GAP, width - box.width - GAP))}px`);
    popover.style.setProperty("top", `${Math.min(Math.max(button.top + button.height / 2 - box.height / 2, GAP), Math.max(GAP, height - box.height - GAP))}px`);
  }
}
export {
  WAVE_CHECK_ATTRIBUTE,
  WAVE_CONFIRM_ATTRIBUTE,
  WAVE_NAME_ATTRIBUTE,
  WAVE_OPEN_SETTINGS_ATTRIBUTE,
  WAVE_POPOVER_ATTRIBUTE,
  WAVE_PREVIEW_ATTRIBUTE,
  WAVE_ROW_ATTRIBUTE,
  WAVE_ROW_ICON_ATTRIBUTE,
  WAVE_STATUS_ATTRIBUTE,
  WavePicker
};
