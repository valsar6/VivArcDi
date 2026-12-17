import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface LinkSite {
  /** The address the pages are served from. */
  origin: string;
  /** The same server under another host name, which counts as another site. */
  elsewhere: string;
  close(): Promise<void>;
}

const page = (title: string, body = ''): string => `<!doctype html><title>${title}</title><p>${title}</p>${body}`;

/**
 * Serves, on the loopback address, a page that redirects to another host (`/redirect` to `/login`), a page
 * with a link to another host (`/links`), and the pages they lead to. `localhost` and `127.0.0.1` are two
 * sites for Peek, so the redirect and the link both leave the site.
 *
 * @returns The two addresses and a way to stop the server.
 */
export async function startLinkSite(): Promise<LinkSite> {
  let elsewhere = '';
  const pages: Record<string, () => { status: number; headers: Record<string, string>; body: string }> = {
    '/redirect': () => ({ status: 302, headers: { Location: `${elsewhere}/login` }, body: '' }),
    '/links': () => ({ status: 200, headers: { 'Content-Type': 'text/html' }, body: page('Links', `<a id="elsewhere" href="${elsewhere}/elsewhere">Elsewhere</a>`) }),
    '/login': () => ({ status: 200, headers: { 'Content-Type': 'text/html' }, body: page('Login') }),
    '/elsewhere': () => ({ status: 200, headers: { 'Content-Type': 'text/html' }, body: page('Elsewhere') }),
  };
  const server = createServer((request, response) => {
    const found = pages[new URL(request.url ?? '/', 'http://127.0.0.1').pathname];
    const { status, headers, body } = found?.() ?? { status: 404, headers: {}, body: '' };
    response.writeHead(status, headers).end(body);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  elsewhere = `http://localhost:${port}`;
  return {
    origin: `http://127.0.0.1:${port}`,
    elsewhere,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}
