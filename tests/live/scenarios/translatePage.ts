import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { GROUP, TAB_BAR_FIELD, TRANSLATE_BUTTON, navigate } from './addressActions.js';

export const TRANSLATE_PATH = '/article';
export const TRANSLATE_POPUP = '.TranslatePopup';

const ARTICLE = `<!doctype html>
<html lang="de">
<head><meta charset="utf-8"><title>Das Wetter in Berlin</title></head>
<body>
<article>
<h1>Das Wetter in Berlin</h1>
<p>Heute ist es in Berlin kühl und windig. Der Himmel ist grau, und am Abend kann es regnen.</p>
<p>Morgen soll die Sonne wieder scheinen. Die Temperaturen steigen auf zwölf Grad.</p>
</article>
</body>
</html>`;
const POLL_MS = 100;
const LOAD_WAIT_MS = 10_000;
const BUTTON_WAIT_MS = 10_000;

export interface TranslatePage {
  /** The address of the served article. */
  url: string;
  close(): Promise<void>;
}

/**
 * Serves, on the loopback address, a German article in a page that declares its language, so that Vivaldi
 * offers to translate it.
 *
 * @returns The address of the article and a way to stop the server.
 */
export async function startTranslatePage(): Promise<TranslatePage> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const headers = { 'Content-Type': 'text/html; charset=utf-8' };
    const status = path === TRANSLATE_PATH ? 200 : 404;
    response.writeHead(status, status === 200 ? headers : undefined).end(status === 200 ? ARTICLE : '');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${TRANSLATE_PATH}`,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}

async function waitForLoad(driver: Driver, url: string): Promise<void> {
  const source = quoteForJavaScriptSource(url);
  const expression = `new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab?.status === 'complete' && tab?.url === ${source})))`;
  const deadline = Date.now() + LOAD_WAIT_MS;
  while (!(await driver.evaluate<boolean>(expression))) {
    if (Date.now() > deadline) {
      throw new Error(`the active tab did not finish loading ${url}`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/**
 * Waits until the address field of the tab bar draws our Translate button.
 *
 * @param driver The lab driver.
 * @param url The address of the page, for the error.
 * @throws {Error} When Vivaldi offers no Translate on the page.
 */
export async function waitForTranslateButton(driver: Driver, url: string): Promise<void> {
  const css = `${TAB_BAR_FIELD} ${GROUP} ${TRANSLATE_BUTTON}`;
  try {
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(css)}) !== null`, BUTTON_WAIT_MS);
  } catch (error) {
    throw new Error(`Vivaldi did not offer Translate for ${url}, so the address field of the tab bar has no Translate button`, {
      cause: error,
    });
  }
}

/**
 * Loads the article of the helper in the active tab and waits until our Translate button is drawn.
 *
 * @param driver The lab driver.
 * @param url The address of the article.
 * @throws {Error} When the page does not load or Vivaldi offers no Translate.
 */
export async function openTranslatePage(driver: Driver, url: string): Promise<void> {
  await navigate(driver, url);
  await waitForLoad(driver, url);
  await waitForTranslateButton(driver, url);
}
