import { BRIDGE_PORT_NAME } from "../modules/settingspage/bridge/BridgeProtocol.js";
class BridgeCallError extends Error {
  kind;
  /**
   * @param kind The error name of the reply.
   * @param message A readable message.
   */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}
class BridgeCaller {
  #runtime;
  #listeners = /* @__PURE__ */ new Map();
  #port = null;
  /** @param runtime The page's `chrome.runtime`. */
  constructor(runtime) {
    this.#runtime = runtime;
  }
  /**
   * @param runtime The page's `chrome.runtime`, whatever it holds.
   * @returns A caller over it, or null when it cannot send messages or open a port.
   */
  static over(runtime) {
    const candidate = runtime;
    return typeof candidate?.sendMessage === "function" && typeof candidate.connect === "function" ? new BridgeCaller(candidate) : null;
  }
  /**
   * Sends one request to the window.
   *
   * @param channel The channel the request belongs to.
   * @param call The operation.
   * @param args Its arguments.
   * @returns The value of the reply.
   * @throws {BridgeCallError} When the window answers an error or does not answer.
   */
  call(channel, call, args = {}) {
    return new Promise((resolve, reject) => {
      this.#runtime.sendMessage({ ...args, vivarcdi: channel, call }, (reply) => {
        const failure = this.#runtime.lastError;
        if (failure !== void 0) {
          reject(new BridgeCallError("unavailable", failure.message ?? "no answer from the window"));
          return;
        }
        this.#settle(reply, resolve, reject);
      });
    });
  }
  /**
   * Listens to the messages the window pushes on the port, opening the port on first use.
   *
   * @param type The `vivarcdi` value of the pushed messages.
   * @param listener Called with each message of that type.
   * @returns A function that removes the listener.
   */
  listen(type, listener) {
    if (this.#port === null) {
      this.#port = this.#open();
    }
    const set = this.#listeners.get(type) ?? /* @__PURE__ */ new Set();
    set.add(listener);
    this.#listeners.set(type, set);
    return () => void set.delete(listener);
  }
  #open() {
    const port = this.#runtime.connect({ name: BRIDGE_PORT_NAME });
    port.onMessage.addListener((message) => {
      const pushed = message;
      this.#listeners.get(String(pushed["vivarcdi"]))?.forEach((listener) => listener(pushed));
    });
    port.onDisconnect.addListener(() => this.#port = null);
    return port;
  }
  #settle(reply, resolve, reject) {
    if (reply === void 0) {
      reject(new BridgeCallError("unavailable", "no answer from the window"));
    } else if (reply.ok) {
      resolve(reply.value);
    } else {
      reject(new BridgeCallError(reply.error, reply.message));
    }
  }
}
export {
  BridgeCallError,
  BridgeCaller
};
