/** The name of the long-lived port the settings page opens to the window. */
export const BRIDGE_PORT_NAME = 'vivarcdi-settings';

/** A request of the page: the channel in `vivarcdi`, the operation in `call`, and its arguments. */
export interface BridgeRequest {
  readonly vivarcdi: string;
  readonly call: string;
  readonly [argument: string]: unknown;
}

/** What the window answers to a request. */
export type BridgeReply =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: string; readonly message: string };

/** The error name a channel answers when the thing it serves is not there. */
export const UNAVAILABLE = 'unavailable';

/** The error name for a call a channel does not know. */
export const UNKNOWN_CALL = 'unknown-call';

/** The error name for a handler that threw. */
export const FAILED = 'failed';

/** The part of a `chrome.runtime.Port` both sides use. */
export interface BridgePort {
  postMessage(message: unknown): void;
  readonly onMessage: { addListener(listener: (message: unknown) => void): void };
  readonly onDisconnect: { addListener(listener: () => void): void };
}

/**
 * Reads a request.
 *
 * @param message Anything a `chrome.runtime` message may carry.
 * @returns The request, or null when the message is not a bridge request.
 */
export function asBridgeRequest(message: unknown): BridgeRequest | null {
  if (typeof message !== 'object' || message === null) {
    return null;
  }
  const { vivarcdi, call } = message as Record<string, unknown>;
  return typeof vivarcdi === 'string' && typeof call === 'string' ? (message as BridgeRequest) : null;
}
