import { CdpConnection } from './CdpConnection.js';

/**
 * Connects to the browser-level target of a running Vivaldi, the one that sees every other target.
 *
 * @param endpoint Base URL of the debugging endpoint.
 * @returns A connection to the browser target.
 * @throws {Error} When the endpoint does not name a browser socket.
 */
export async function connectBrowser(endpoint: string): Promise<CdpConnection> {
  const version = (await (await fetch(`${endpoint}/json/version`)).json()) as { webSocketDebuggerUrl?: string };
  if (version.webSocketDebuggerUrl === undefined) {
    throw new Error(`No browser socket at ${endpoint}`);
  }
  return CdpConnection.connect(version.webSocketDebuggerUrl);
}
