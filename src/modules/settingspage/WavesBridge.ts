import { UNAVAILABLE, UNKNOWN_CALL } from './bridge/BridgeProtocol.js';
import type { BridgeRequest } from './bridge/BridgeProtocol.js';
import { WAVES_CHANGED, WAVES_CHANNEL } from './bridge/WavesProtocol.js';
import type { WaveInfo } from './bridge/WavesProtocol.js';
import { BridgeError } from './BridgeListener.js';
import type { BridgeListener } from './BridgeListener.js';

/** The key under which the toolbar waves module publishes its service. */
export const WAVES_SERVICE_KEY = Symbol.for('vivarcdi.waves');

/** The service of the toolbar waves module, as the bridge uses it. */
export interface WavesService {
  readonly waves: readonly WaveInfo[];
  current(): string | null;
  needsConfirmation(id: string): boolean;
  choose(id: string, choice: { readonly confirmed: boolean }): Promise<void>;
  onChange(listener: (current: string | null) => void): () => void;
}

/** Window side of the waves channel: answers the page from the service the module publishes. */
export class WavesBridge {
  readonly #listener: BridgeListener;
  readonly #host: object;
  #followed: WavesService | null = null;
  #unfollow: (() => void) | null = null;

  /**
   * @param listener The window's shared listener; the bridge registers the `waves` channel on it.
   * @param host The object that holds the published service; `globalThis` in the window.
   */
  constructor(listener: BridgeListener, host: object = globalThis) {
    this.#listener = listener;
    this.#host = host;
  }

  /** Registers the channel. */
  public start(): void {
    this.#listener.register(WAVES_CHANNEL, (request) => this.#answer(request));
  }

  /** Stops following the service's changes. */
  public stop(): void {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#followed = null;
  }

  #answer(request: BridgeRequest): Promise<unknown> {
    const service = Reflect.get(this.#host, WAVES_SERVICE_KEY) as WavesService | undefined;
    if (service === undefined) {
      return Promise.reject(new BridgeError(UNAVAILABLE, 'the waves service is not published'));
    }
    this.#follow(service);
    switch (request.call) {
      case 'list':
        return Promise.resolve(service.waves);
      case 'current':
        return Promise.resolve(service.current());
      case 'needsConfirmation':
        return new Promise((resolve) => resolve(service.needsConfirmation(String(request['id']))));
      case 'choose':
        return service.choose(String(request['id']), { confirmed: request['confirmed'] === true });
      default:
        return Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${request.call}"`));
    }
  }

  #follow(service: WavesService): void {
    if (this.#followed === service) {
      return;
    }
    this.#unfollow?.();
    this.#followed = service;
    this.#unfollow = service.onChange((current) => this.#listener.broadcast({ vivarcdi: WAVES_CHANGED, current }));
  }
}
