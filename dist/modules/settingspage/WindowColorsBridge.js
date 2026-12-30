import { FrameTask } from "../../core/support/FrameTask.js";
import { GRADIENT_ATTRIBUTE, PALETTE_ATTRIBUTE } from "../../shared/look/LookMarks.js";
import { UNAVAILABLE, UNKNOWN_CALL } from "./bridge/BridgeProtocol.js";
import { READ_COLORS, WINDOW_COLORS_CHANGED, WINDOW_COLORS_CHANNEL } from "./bridge/WindowColorsProtocol.js";
import { BridgeError } from "./BridgeListener.js";
const WATCHED = ["style", "class", PALETTE_ATTRIBUTE, GRADIENT_ATTRIBUTE];
class WindowColorsBridge {
  #listener;
  #services;
  #push;
  #observer = null;
  #sent = "";
  #stopped = false;
  /**
   * @param listener The window's shared listener; the bridge registers the `window-colors` channel on it.
   * @param services What the bridge reads the colors from.
   */
  constructor(listener, services) {
    this.#listener = listener;
    this.#services = services;
    this.#push = new FrameTask(() => this.#pushChanges(), services.timing);
  }
  /**
   * Registers the channel as soon as the id of the window is known.
   *
   * @returns Resolves when the channel answers, or when the window has no id and it never will.
   */
  async start() {
    const { runtime, logger } = this.#services;
    try {
      const windowId = await runtime.currentWindowId();
      if (!this.#stopped) {
        this.#listener.registerForWindow(WINDOW_COLORS_CHANNEL, windowId, {
          answer: ({ call }) => this.#answer(call),
          pagesChanged: (open) => open === 0 ? this.#rest() : this.#watch()
        });
      }
    } catch (error) {
      logger.warn("the settings page keeps its neutral colors: this window has no id", error);
    }
  }
  /** Stops watching the window; the listener forgets the channel when it is detached. */
  stop() {
    this.#stopped = true;
    this.#rest();
  }
  #answer(call) {
    if (call !== READ_COLORS) {
      return Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${call}"`));
    }
    const colors = this.#read();
    return colors === null ? Promise.reject(new BridgeError(UNAVAILABLE, "the window has no colors to read")) : Promise.resolve(colors);
  }
  #watch() {
    const browser = this.#browser();
    if (this.#observer !== null || browser === null || this.#stopped) {
      return;
    }
    this.#observer = new MutationObserver(() => this.#push.request());
    this.#observer.observe(browser, { attributes: true, attributeFilter: WATCHED });
    this.#push.request();
  }
  #rest() {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#push.cancel();
    this.#sent = "";
  }
  #pushChanges() {
    const colors = this.#read();
    const text = JSON.stringify(colors);
    if (colors === null || text === this.#sent) {
      return;
    }
    this.#sent = text;
    this.#listener.sendToWindow(WINDOW_COLORS_CHANNEL, { vivarcdi: WINDOW_COLORS_CHANGED, colors });
  }
  #browser() {
    return this.#services.document.querySelector(this.#services.browser);
  }
  #read() {
    const browser = this.#browser();
    const style = browser === null ? void 0 : this.#services.document.defaultView?.getComputedStyle(browser);
    if (style === void 0) {
      return null;
    }
    const value = (name) => style.getPropertyValue(name).trim();
    return {
      space: value("--vivarcdi-space") || value("--colorBg"),
      ink: value("--vivarcdi-ink") || value("--colorFg"),
      gradient: value("--vivarcdi-gradient"),
      highlight: value("--colorHighlightBg")
    };
  }
}
export {
  WindowColorsBridge
};
