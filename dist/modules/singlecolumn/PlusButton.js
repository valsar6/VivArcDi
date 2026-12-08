const PRESS_EVENTS = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
const KEY_EVENTS = ["keydown", "keyup"];
const ACTIVATION_KEYS = /* @__PURE__ */ new Set(["Enter", " "]);
const PRIMARY_BUTTON = 0;
class PlusButton {
  #deps;
  #last = null;
  #passing = false;
  /**
   * Takes over the activation of Vivaldi's `NewTab` button in the tab bar, so that a plain click,
   * Enter or Space opens the "+" menu instead of a tab. A modified or non-primary click goes on to
   * Vivaldi untouched.
   *
   * @param dependencies The document, Vivaldi's button, what an activation does and how to press it
   *   again.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Starts listening, in the capture phase.
   */
  start() {
    PRESS_EVENTS.forEach((type) => this.#deps.document.addEventListener(type, this.#onPress, true));
    KEY_EVENTS.forEach((type) => this.#deps.document.addEventListener(type, this.#onKey, true));
  }
  /**
   * Stops listening and forgets the last button.
   */
  stop() {
    PRESS_EVENTS.forEach((type) => this.#deps.document.removeEventListener(type, this.#onPress, true));
    KEY_EVENTS.forEach((type) => this.#deps.document.removeEventListener(type, this.#onKey, true));
    this.#last = null;
  }
  /**
   * Presses the last activated button while the listeners let the events pass, so that Vivaldi
   * opens its tab as it would without VivArcDi.
   *
   * @returns Whether the button was still there to press.
   */
  passThrough() {
    const button = this.#last;
    if (button === null || !button.isConnected) {
      return false;
    }
    this.#passing = true;
    try {
      this.#deps.gestures.click(button);
    } finally {
      this.#passing = false;
    }
    return true;
  }
  #onPress = (event) => {
    const press = event;
    const button = this.#passing ? null : this.#buttonOf(event.target);
    if (button === null || press.button !== PRIMARY_BUTTON || isModified(press)) {
      return;
    }
    take(event);
    if (event.type === "click") {
      this.#taken(button);
    }
  };
  #onKey = (event) => {
    const key = event;
    const button = this.#passing ? null : this.#buttonOf(event.target);
    if (button === null || !ACTIVATION_KEYS.has(key.key) || isModified(key)) {
      return;
    }
    take(event);
    if (event.type === "keydown") {
      this.#taken(button);
    }
  };
  #buttonOf(target) {
    return target?.closest?.(this.#deps.selector) ?? null;
  }
  #taken(button) {
    this.#last = button;
    this.#deps.activate(button);
  }
}
const isModified = (event) => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
const take = (event) => {
  event.preventDefault();
  event.stopPropagation();
};
export {
  PlusButton
};
