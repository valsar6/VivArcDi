import { BRIDGE_PORT_NAME } from '../modules/settingspage/bridge/BridgeProtocol.js';
import type { BridgePort, BridgeReply } from '../modules/settingspage/bridge/BridgeProtocol.js';

/** The part of the page's `chrome.runtime` the bridge uses. */
export interface PageRuntime {
  readonly lastError?: { readonly message?: string | undefined } | undefined;
  sendMessage(message: unknown, callback: (reply: unknown) => void): void;
  connect(info: { readonly name: string }): BridgePort;
}

/** A failure the window reported: `kind` is the error name and `message` is readable. */
export class BridgeCallError extends Error {
  public readonly kind: string;

  /**
   * @param kind The error name of the reply.
   * @param message A readable message.
   */
  constructor(kind: string, message: string) {
    super(message);
    this.kind = kind;
  }
}

type PushListener = (message: Record<string, unknown>) => void;

/** Page side of the bridge: requests over `chrome.runtime.sendMessage`, pushes over one port. */
export class BridgeCaller {
  readonly #runtime: PageRuntime;
  readonly #listeners = new Map<string, Set<PushListener>>();
  #port: BridgePort | null = null;

  /** @param runtime The page's `chrome.runtime`. */
  constructor(runtime: PageRuntime) {
    this.#runtime = runtime;
  }

  /**
   * @param runtime The page's `chrome.runtime`, whatever it holds.
   * @returns A caller over it, or null when it cannot send messages or open a port.
   */
  public static over(runtime: unknown): BridgeCaller | null {
    const candidate = runtime as Partial<PageRuntime> | undefined;
    return typeof candidate?.sendMessage === 'function' && typeof candidate.connect === 'function' ? new BridgeCaller(candidate as PageRuntime) : null;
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
  public call(channel: string, call: string, args: Record<string, unknown> = {}): Promise<unknown> {
    return new Promise((resolve, reject) => {
      this.#runtime.sendMessage({ ...args, vivarcdi: channel, call }, (reply) => {
        const failure = this.#runtime.lastError;
        if (failure !== undefined) {
          reject(new BridgeCallError('unavailable', failure.message ?? 'no answer from the window'));
          return;
        }
        this.#settle(reply as BridgeReply | undefined, resolve, reject);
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
  public listen(type: string, listener: PushListener): () => void {
    if (this.#port === null) {
      this.#port = this.#open();
    }
    const set = this.#listeners.get(type) ?? new Set<PushListener>();
    set.add(listener);
    this.#listeners.set(type, set);
    return () => void set.delete(listener);
  }

  #open(): BridgePort {
    const port = this.#runtime.connect({ name: BRIDGE_PORT_NAME });
    port.onMessage.addListener((message) => {
      const pushed = message as Record<string, unknown>;
      this.#listeners.get(String(pushed['vivarcdi']))?.forEach((listener) => listener(pushed));
    });
    port.onDisconnect.addListener(() => (this.#port = null));
    return port;
  }

  #settle(reply: BridgeReply | undefined, resolve: (value: unknown) => void, reject: (error: Error) => void): void {
    if (reply === undefined) {
      reject(new BridgeCallError('unavailable', 'no answer from the window'));
    } else if (reply.ok) {
      resolve(reply.value);
    } else {
      reject(new BridgeCallError(reply.error, reply.message));
    }
  }
}
