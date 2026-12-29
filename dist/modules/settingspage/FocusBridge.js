import { UNKNOWN_CALL } from "./bridge/BridgeProtocol.js";
import { FOCUS_CHANNEL, TAKE_FOCUS } from "./bridge/FocusProtocol.js";
import { BridgeError } from "./BridgeListener.js";
const PAGE_TAG = "WEBVIEW";
class FocusBridge {
  #listener;
  #document;
  /**
   * @param listener The window's shared listener; the bridge registers the `focus` channel on it.
   * @param document The document of Vivaldi's browser window.
   */
  constructor(listener, document) {
    this.#listener = listener;
    this.#document = document;
  }
  /** Registers the channel. */
  start() {
    this.#listener.register(FOCUS_CHANNEL, ({ call }) => call === TAKE_FOCUS ? this.#take() : Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${call}"`)));
  }
  #take() {
    const active = this.#document.activeElement;
    if (active?.tagName === PAGE_TAG) {
      active.blur();
    }
    return Promise.resolve();
  }
}
export {
  FocusBridge
};
