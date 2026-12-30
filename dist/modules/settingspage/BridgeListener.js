import { asBridgeRequest, BRIDGE_PORT_NAME, FAILED } from "./bridge/BridgeProtocol.js";
class BridgeError extends Error {
  kind;
  /**
   * @param kind The error name the reply carries.
   * @param message A readable message.
   */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}
function windowOf(sender) {
  const id = sender?.tab?.windowId;
  return typeof id === "number" ? id : null;
}
class BridgeListener {
  #handlers = /* @__PURE__ */ new Map();
  #bound = /* @__PURE__ */ new Map();
  #ports = /* @__PURE__ */ new Map();
  #runtime = null;
  /**
   * Answers the requests of one channel.
   *
   * @param channel The `vivarcdi` value the handler serves.
   * @param handler Called with each request of the channel.
   */
  register(channel, handler) {
    this.#handlers.set(channel, handler);
  }
  /**
   * Answers the requests of one channel, but only those that come from a page of the given window. A
   * request reaches every window and the first answer wins, so a channel whose answer differs from
   * window to window must stay silent for the others.
   *
   * @param channel The `vivarcdi` value the channel serves.
   * @param windowId The id of this window.
   * @param served What the channel does.
   */
  registerForWindow(channel, windowId, served) {
    this.#bound.set(channel, { ...served, windowId });
    this.#countPages();
  }
  /**
   * Starts listening.
   *
   * @param runtime The window's `chrome.runtime`.
   */
  attach(runtime) {
    this.#runtime = runtime;
    runtime.onMessage.addListener(this.#onMessage);
    runtime.onConnect.addListener(this.#onConnect);
  }
  /** Stops listening and forgets the ports and the channels of the window. */
  detach() {
    this.#runtime?.onMessage.removeListener(this.#onMessage);
    this.#runtime?.onConnect.removeListener(this.#onConnect);
    this.#runtime = null;
    this.#ports.clear();
    this.#bound.clear();
  }
  /**
   * Pushes a message to every open page.
   *
   * @param message What to send.
   */
  broadcast(message) {
    this.#ports.forEach((_windowId, port) => port.postMessage(message));
  }
  /**
   * Pushes a message to the open pages of the window a channel serves.
   *
   * @param channel A channel registered with `registerForWindow`.
   * @param message What to send.
   */
  sendToWindow(channel, message) {
    const served = this.#bound.get(channel);
    this.#ports.forEach((windowId, port) => {
      if (served !== void 0 && windowId === served.windowId) {
        port.postMessage(message);
      }
    });
  }
  #onMessage = (message, sender, reply) => {
    const request = asBridgeRequest(message);
    const handler = request === null ? void 0 : this.#handlerOf(request.vivarcdi, sender);
    if (request === null || handler === void 0) {
      return false;
    }
    handler(request).then(
      (value) => reply({ ok: true, value }),
      (error) => reply(this.#failure(error))
    );
    return true;
  };
  #onConnect = (port) => {
    if (port.name !== BRIDGE_PORT_NAME) {
      return;
    }
    this.#ports.set(port, windowOf(port.sender));
    port.onDisconnect.addListener(() => {
      this.#ports.delete(port);
      this.#countPages();
    });
    this.#countPages();
  };
  #handlerOf(channel, sender) {
    const served = this.#bound.get(channel);
    if (served === void 0) {
      return this.#handlers.get(channel);
    }
    return windowOf(sender) === served.windowId ? served.answer : void 0;
  }
  #countPages() {
    const windows = [...this.#ports.values()];
    this.#bound.forEach(({ windowId, pagesChanged }) => pagesChanged(windows.filter((id) => id === windowId).length));
  }
  #failure(error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: error instanceof BridgeError ? error.kind : FAILED, message };
  }
}
export {
  BridgeError,
  BridgeListener
};
