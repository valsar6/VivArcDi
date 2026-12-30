import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';

const PAGE = '<!doctype html><html lang="en"><head><title>A page over http</title></head><body><p>A page over http.</p></body></html>';

export interface InsecurePage {
  /** The address of the served page. */
  url: string;
  close(): Promise<void>;
}

interface NetworkAddress {
  address: string;
  family: string;
  internal: boolean;
}

/**
 * @param addresses The network addresses of the machine.
 * @returns The first IPv4 address that is not the loopback one.
 * @throws {Error} When there is none.
 */
export function outsideAddress(addresses: NetworkAddress[]): string {
  const found = addresses.find((entry) => entry.family === 'IPv4' && !entry.internal);
  if (found === undefined) {
    throw new Error('the machine has no address outside the loopback one, so no page is insecure for Vivaldi');
  }
  return found.address;
}

/**
 * Serves a page over http on an address of the machine that is not the loopback one: Vivaldi gives no warning
 * state to a loopback page.
 *
 * @param host The address to serve the page on.
 * @returns The address of the page and a way to stop the server.
 */
export async function startInsecurePage(
  host: string = outsideAddress(Object.values(networkInterfaces()).flatMap((entries) => entries ?? [])),
): Promise<InsecurePage> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGE);
  });
  await new Promise<void>((done) => server.listen(0, host, done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://${host}:${port}/`,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}
