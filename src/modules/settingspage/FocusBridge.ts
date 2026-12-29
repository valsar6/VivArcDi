import { UNKNOWN_CALL } from './bridge/BridgeProtocol.js';
import { FOCUS_CHANNEL, TAKE_FOCUS } from './bridge/FocusProtocol.js';
import { BridgeError } from './BridgeListener.js';
import type { BridgeListener } from './BridgeListener.js';

const PAGE_TAG = 'WEBVIEW';

/**
 * Window side of the focus channel. While a page has the focus, `document.hasFocus()` is false in
 * the window, so whatever waits for a quiet moment, such as the workspace sync, waits for ever.
 */
export class FocusBridge {
  readonly #listener: BridgeListener;
  readonly #document: Document;

  /**
   * @param listener The window's shared listener; the bridge registers the `focus` channel on it.
   * @param document The document of Vivaldi's browser window.
   */
  constructor(listener: BridgeListener, document: Document) {
    this.#listener = listener;
    this.#document = document;
  }

  /** Registers the channel. */
  public start(): void {
    this.#listener.register(FOCUS_CHANNEL, ({ call }) => (call === TAKE_FOCUS ? this.#take() : Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${call}"`))));
  }

  #take(): Promise<void> {
    const active = this.#document.activeElement;
    if (active?.tagName === PAGE_TAG) {
      (active as HTMLElement).blur();
    }
    return Promise.resolve();
  }
}
