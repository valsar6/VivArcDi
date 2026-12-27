import { UNAVAILABLE, UNKNOWN_CALL } from "./bridge/BridgeProtocol.js";
import { WAVES_CHANGED, WAVES_CHANNEL } from "./bridge/WavesProtocol.js";
import { BridgeError } from "./BridgeListener.js";
const WAVES_SERVICE_KEY = /* @__PURE__ */ Symbol.for("vivarcdi.waves");
class WavesBridge {
  #listener;
  #host;
  #followed = null;
  #unfollow = null;
  /**
   * @param listener The window's shared listener; the bridge registers the `waves` channel on it.
   * @param host The object that holds the published service; `globalThis` in the window.
   */
  constructor(listener, host = globalThis) {
    this.#listener = listener;
    this.#host = host;
  }
  /** Registers the channel. */
  start() {
    this.#listener.register(WAVES_CHANNEL, (request) => this.#answer(request));
  }
  /** Stops following the service's changes. */
  stop() {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#followed = null;
  }
  #answer(request) {
    const service = Reflect.get(this.#host, WAVES_SERVICE_KEY);
    if (service === void 0) {
      return Promise.reject(new BridgeError(UNAVAILABLE, "the waves service is not published"));
    }
    this.#follow(service);
    switch (request.call) {
      case "list":
        return Promise.resolve(service.waves);
      case "current":
        return Promise.resolve(service.current());
      case "needsConfirmation":
        return new Promise((resolve) => resolve(service.needsConfirmation(String(request["id"]))));
      case "choose":
        return service.choose(String(request["id"]), { confirmed: request["confirmed"] === true });
      default:
        return Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${request.call}"`));
    }
  }
  #follow(service) {
    if (this.#followed === service) {
      return;
    }
    this.#unfollow?.();
    this.#followed = service;
    this.#unfollow = service.onChange((current) => this.#listener.broadcast({ vivarcdi: WAVES_CHANGED, current }));
  }
}
export {
  WAVES_SERVICE_KEY,
  WavesBridge
};
