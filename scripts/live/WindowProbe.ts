import { setTimeout as sleep } from 'node:timers/promises';
import type { CdpConnection } from './cdp/CdpConnection.js';
import { readMarkers } from './MarkerProbe.js';

export type Connector = (socketUrl: string) => Promise<CdpConnection>;

const PROBE_EXPRESSION = `JSON.stringify([
  location.href,
  document.readyState,
  document.scripts.length,
  document.body ? document.body.children.length : -1,
  !!document.querySelector('#browser'),
  typeof vivaldi,
  typeof chrome === 'object' ? typeof chrome.tabs : 'nochrome',
  typeof chrome === 'object' ? typeof chrome.windows : 'nochrome',
  document.title,
])`;
const PROBE_TIMEOUT_MS = 3000;
const PROBE_WIDTH = 220;
/**
 * Scheme of the pages Vivaldi serves its own interface from.
 */
export const EXTENSION_SCHEME = 'chrome-extension:';
const EXTENSION_ORIGIN = new RegExp(`${EXTENSION_SCHEME}//[a-p]{32}`, 'g');

/**
 * Cuts a text short for a diagnostic line and shortens extension origins.
 *
 * @param text The text.
 * @param width The longest result.
 * @returns The text, at most `width` characters.
 */
export function shorten(text: string, width: number): string {
  return text.replace(EXTENSION_ORIGIN, `${EXTENSION_SCHEME}//ext`).slice(0, width);
}

/**
 * Words why a diagnostic read failed.
 *
 * @param error What was thrown.
 * @returns A short text.
 */
export function unreadable(error: unknown): string {
  return `unreadable (${error instanceof Error ? error.message : String(error)})`;
}

/**
 * Reads a compact state of a page through a connection: address, ready state, scripts, body children,
 * browser element, and the vivaldi and chrome APIs.
 *
 * @param cdp A connection to the page.
 * @returns A JSON array as text, or why it could not be read.
 */
export async function probeWindow(cdp: CdpConnection): Promise<string> {
  return cdp
    .send('Runtime.evaluate', { expression: PROBE_EXPRESSION, returnByValue: true })
    .then((reply) => {
      const value = (reply['result'] as { value?: unknown } | undefined)?.value;
      return typeof value === 'string' ? shorten(value, PROBE_WIDTH) : 'unreadable';
    })
    .catch(unreadable);
}

/**
 * Opens a short separate connection to a target, probes it and closes the connection.
 *
 * @param socketUrl The `webSocketDebuggerUrl` of the target.
 * @param connect Opens a connection.
 * @param markers Receives the markers of the target, read on the same connection.
 * @returns The probe, or why it could not be read in time.
 */
export async function probeTarget(socketUrl: string, connect: Connector, markers?: (text: string) => void): Promise<string> {
  const work = connect(socketUrl).then(async (opened) => {
    try {
      const probe = await probeWindow(opened);
      markers?.(await readMarkers(opened));
      return probe;
    } finally {
      opened.close();
    }
  });
  const limit = sleep(PROBE_TIMEOUT_MS, 'timeout', { ref: false });
  return Promise.race([work, limit]).catch(unreadable);
}
