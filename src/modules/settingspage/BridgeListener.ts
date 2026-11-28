import { asBridgeRequest, BRIDGE_PORT_NAME, FAILED } from './bridge/BridgeProtocol.js';
import type { BridgePort, BridgeReply, BridgeRequest } from './bridge/BridgeProtocol.js';

/** What a channel answers to a request; a rejection becomes an `{ ok: false }` reply. */
export type BridgeHandler = (request: BridgeRequest) => Promise<unknown>;

/** An error a handler throws to name the failure the page sees. */
export class BridgeError extends Error {
  public readonly kind: string;

  /**
   * @param kind The error name the reply carries.
   * @param message A readable message.
   */
  constructor(kind: string, message: string) {
    super(message);
    this.kind = kind;
  }
}

type MessageListener = (message: unknown, sender: unknown, reply: (reply: BridgeReply) => void) => boolean;
type ConnectListener = (port: BridgePort & { readonly name?: string }) => void;

/** The `chrome.runtime` events the window listens to. */
export interface WindowRuntime {
  readonly onMessage: { addListener(l: MessageListener): void; removeListener(l: MessageListener): void };
  readonly onConnect: { addListener(l: ConnectListener): void; removeListener(l: ConnectListener): void };
}

/** The one `onMessage` and `onConnect` handler of the window: routes by channel, keeps the ports. */
export class BridgeListener {
  readonly #handlers = new Map<string, BridgeHandler>();
  readonly #ports = new Set<BridgePort>();
  #runtime: WindowRuntime | null = null;

  /**
   * Answers the requests of one channel.
   *
   * @param channel The `vivarcdi` value the handler serves.
   * @param handler Called with each request of the channel.
   */
  public register(channel: string, handler: BridgeHandler): void {
    this.#handlers.set(channel, handler);
  }

  /**
   * Starts listening.
   *
   * @param runtime The window's `chrome.runtime`.
   */
  public attach(runtime: WindowRuntime): void {
    this.#runtime = runtime;
    runtime.onMessage.addListener(this.#onMessage);
    runtime.onConnect.addListener(this.#onConnect);
  }

  /** Stops listening and forgets the ports. */
  public detach(): void {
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
  public broadcast(message: unknown): void {
    this.#ports.forEach((port) => port.postMessage(message));
  }

  readonly #onMessage: MessageListener = (message, _sender, reply) => {
    const request = asBridgeRequest(message);
    const handler = request === null ? undefined : this.#handlers.get(request.vivarcdi);
    if (request === null || handler === undefined) {
      return false;
    }
    handler(request).then(
      (value) => reply({ ok: true, value }),
      (error: unknown) => reply(this.#failure(error)),
    );
    return true;
  };

  readonly #onConnect: ConnectListener = (port) => {
    if (port.name !== BRIDGE_PORT_NAME) {
      return;
    }
    this.#ports.add(port);
    port.onDisconnect.addListener(() => void this.#ports.delete(port));
  };

  #failure(error: unknown): BridgeReply {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: error instanceof BridgeError ? error.kind : FAILED, message };
  }
}
