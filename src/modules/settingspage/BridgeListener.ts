import { asBridgeRequest, BRIDGE_PORT_NAME, FAILED } from './bridge/BridgeProtocol.js';
import type { BridgePort, BridgeReply, BridgeRequest } from './bridge/BridgeProtocol.js';

/** What a channel answers to a request; a rejection becomes an `{ ok: false }` reply. */
export type BridgeHandler = (request: BridgeRequest) => Promise<unknown>;

/** A channel that serves only the pages of one window. */
export interface WindowChannel {
  /** Answers a request of a page of the window. */
  readonly answer: BridgeHandler;
  /** Called at once and at each change with how many pages of the window have their port open. */
  readonly pagesChanged: (open: number) => void;
}

interface BoundChannel extends WindowChannel {
  readonly windowId: number;
}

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
type ConnectListener = (port: BridgePort & { readonly name?: string; readonly sender?: unknown }) => void;

/** The `chrome.runtime` events the window listens to. */
export interface WindowRuntime {
  readonly onMessage: { addListener(l: MessageListener): void; removeListener(l: MessageListener): void };
  readonly onConnect: { addListener(l: ConnectListener): void; removeListener(l: ConnectListener): void };
}

function windowOf(sender: unknown): number | null {
  const id = (sender as { tab?: { windowId?: unknown } } | null | undefined)?.tab?.windowId;
  return typeof id === 'number' ? id : null;
}

/** The one `onMessage` and `onConnect` handler of the window: routes by channel, keeps the ports. */
export class BridgeListener {
  readonly #handlers = new Map<string, BridgeHandler>();
  readonly #bound = new Map<string, BoundChannel>();
  readonly #ports = new Map<BridgePort, number | null>();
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
   * Answers the requests of one channel, but only those that come from a page of the given window. A
   * request reaches every window and the first answer wins, so a channel whose answer differs from
   * window to window must stay silent for the others.
   *
   * @param channel The `vivarcdi` value the channel serves.
   * @param windowId The id of this window.
   * @param served What the channel does.
   */
  public registerForWindow(channel: string, windowId: number, served: WindowChannel): void {
    this.#bound.set(channel, { ...served, windowId });
    this.#countPages();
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

  /** Stops listening and forgets the ports and the channels of the window. */
  public detach(): void {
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
  public broadcast(message: unknown): void {
    this.#ports.forEach((_windowId, port) => port.postMessage(message));
  }

  /**
   * Pushes a message to the open pages of the window a channel serves.
   *
   * @param channel A channel registered with `registerForWindow`.
   * @param message What to send.
   */
  public sendToWindow(channel: string, message: unknown): void {
    const served = this.#bound.get(channel);
    this.#ports.forEach((windowId, port) => {
      if (served !== undefined && windowId === served.windowId) {
        port.postMessage(message);
      }
    });
  }

  readonly #onMessage: MessageListener = (message, sender, reply) => {
    const request = asBridgeRequest(message);
    const handler = request === null ? undefined : this.#handlerOf(request.vivarcdi, sender);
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
    this.#ports.set(port, windowOf(port.sender));
    port.onDisconnect.addListener(() => {
      this.#ports.delete(port);
      this.#countPages();
    });
    this.#countPages();
  };

  #handlerOf(channel: string, sender: unknown): BridgeHandler | undefined {
    const served = this.#bound.get(channel);
    if (served === undefined) {
      return this.#handlers.get(channel);
    }
    return windowOf(sender) === served.windowId ? served.answer : undefined;
  }

  #countPages(): void {
    const windows = [...this.#ports.values()];
    this.#bound.forEach(({ windowId, pagesChanged }) => pagesChanged(windows.filter((id) => id === windowId).length));
  }

  #failure(error: unknown): BridgeReply {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: error instanceof BridgeError ? error.kind : FAILED, message };
  }
}
