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
class BridgeListener {
  #handlers = /* @__PURE__ */ new Map();
  #ports = /* @__PURE__ */ new Set();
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
   * Starts listening.
   *
   * @param runtime The window's `chrome.runtime`.
   */
  attach(runtime) {
    this.#runtime = runtime;
    runtime.onMessage.addListener(this.#onMessage);
    runtime.onConnect.addListener(this.#onConnect);
  }
  /** Stops listening and forgets the ports. */
  detach() {
    this.#runtime?.onMessage.removeListener(this.#onMessage);
    this.#runtime?.onConnect.removeListener(this.#onConnect);
    this.#runtime = null;
    this.#ports.clear();
  }
  /**
   * Pushes a message to every open page.
   *
   * @param message What to send.
   */
  broadcast(message) {
    this.#ports.forEach((port) => port.postMessage(message));
  }
  #onMessage = (message, _sender, reply) => {
    const request = asBridgeRequest(message);
    const handler = request === null ? void 0 : this.#handlers.get(request.vivarcdi);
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
    this.#ports.add(port);
    port.onDisconnect.addListener(() => void this.#ports.delete(port));
  };
  #failure(error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: error instanceof BridgeError ? error.kind : FAILED, message };
  }
}
export {
  BridgeError,
  BridgeListener
};
