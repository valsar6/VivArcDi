import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { NotCheckedHere } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { navigate, withAddressInTabBar } from './addressActions.js';
import { clickInPanel } from './panelActions.js';
import {
  closeSiteControls,
  CONTROLS_PANEL,
  expectThat,
  openSiteControls,
} from './siteControls.js';
import {
  closeSiteDataDialog,
  openSiteDataDialog,
  showsOwnSiteDataDialog,
  SITE_DATA_BUTTON,
  SITE_DATA_CLEAR,
  SITE_DATA_DIALOG,
  siteDataLoaded,
} from './siteDataDialog.js';

const PAGE_PATH = '/vivarcdi-site-data';
const TITLE = 'VivArcDi site data lab';
const PAGE = (title: string): string => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${title}</title></head>
<body><p>This page keeps a cookie and a local storage entry for the site data dialog.</p></body>
</html>`;
const POLL_MS = 100;
const LOAD_WAIT_MS = 10_000;

interface LabPage {
  url: string;
  hits(): number;
  close(): Promise<void>;
}

/**
 * Serves, on the loopback address, a plain page of its own origin, so that its cookie and storage start empty.
 * The title counts the loads, so the scenario can wait for the reload without touching the page.
 *
 * @returns The address of the page, its load count and a way to stop the server.
 */
async function startPage(): Promise<LabPage> {
  let hits = 0;
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const status = path === PAGE_PATH ? 200 : 404;
    if (status === 200) hits += 1;
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }).end(status === 200 ? PAGE(`${TITLE} ${hits}`) : '');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${PAGE_PATH}`,
    hits: (): number => hits,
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

async function waitForTitle(driver: Driver, title: string): Promise<void> {
  const source = quoteForJavaScriptSource(title);
  await expectThat(
    driver,
    `new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab?.status === 'complete' && tab?.title === ${source})))`,
    `the active tab did not reload as ${title}`,
  );
}

async function seed(driver: Driver, url: string): Promise<void> {
  const seeded = await driver.evaluateInTab<boolean>(
    url,
    `(() => {
      document.cookie = 'vivarcdi_lab=1; path=/';
      localStorage.setItem('vivarcdi_lab', '1');
      window.vivarcdiLabMark = true;
      return document.cookie.includes('vivarcdi_lab=1') && localStorage.getItem('vivarcdi_lab') === '1';
    })()`,
  );
  if (!seeded) {
    throw new Error('the page did not keep its cookie and local storage entry');
  }
}

async function dialogShows(driver: Driver, cookies: string, storages: string): Promise<void> {
  const state = await driver.evaluate<{ cookies: string | null; storages: string | null }>(`(() => {
    const dialog = document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)});
    const count = (name) => dialog?.querySelector('[data-vivarcdi-site-data-row="' + name + '"] [data-vivarcdi-site-data-count]')?.textContent ?? null;
    return { cookies: count('cookies'), storages: count('storages') };
  })()`);
  if (state.cookies !== cookies || state.storages !== storages) {
    throw new Error(`the dialog shows ${state.cookies} cookies and ${state.storages} storages instead of ${cookies} and ${storages}`);
  }
}

const scenario: Scenario = {
  name: 'the site data dialog clears the data of the site',
  spec: '096',
  run: async (driver) => {
    if (!(await showsOwnSiteDataDialog(driver))) {
      throw new NotCheckedHere('VivArcDi shows its own site data dialog on Linux only');
    }
    const page = await startPage();
    try {
      await withAddressInTabBar(driver, async () => {
        await navigate(driver, page.url);
        await waitForLoad(driver, page.url);
        await waitForTitle(driver, `${TITLE} 1`);
        await seed(driver, page.url);
        await openSiteControls(driver);
        await openSiteDataDialog(driver);
        await expectThat(
          driver,
          `document.querySelector(${quoteForJavaScriptSource(`${SITE_DATA_DIALOG} [data-vivarcdi-site-data-host]`)})?.textContent === '127.0.0.1'`,
          'the site data dialog does not show the host of the page',
        );
        await siteDataLoaded(driver);
        await dialogShows(driver, '1', '1');
        await clickInPanel(driver, SITE_DATA_CLEAR);
        await expectThat(
          driver,
          `(() => {
            const dialog = document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)});
            const status = dialog?.querySelector('[data-vivarcdi-site-data-status]');
            return status?.textContent === 'Site data cleared' && status.getAttribute('data-vivarcdi-site-data-status') === 'cleared';
          })()`,
          'the dialog does not say that the site data was cleared',
        );
        await dialogShows(driver, '0', '0');
        await waitForTitle(driver, `${TITLE} 2`);
        const empty = await driver.evaluate<boolean>(`(() => {
          const dialog = document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)});
          const clear = dialog?.querySelector('button[data-vivarcdi-site-data-clear]');
          const reason = dialog?.querySelector('[data-vivarcdi-site-data-reason]');
          return clear?.getAttribute('aria-disabled') === 'true' && reason?.textContent === 'Nothing stored for this site.' && reason.hasAttribute('hidden') === false;
        })()`);
        if (!empty) {
          throw new Error('the dialog does not show the empty state with Clear off after clearing');
        }
        await closeSiteDataDialog(driver);
        await expectThat(
          driver,
          `document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)}) !== null && document.activeElement === document.querySelector(${quoteForJavaScriptSource(SITE_DATA_BUTTON)})`,
          'Escape closed the panel or did not return the focus to Cookies and site data',
        );
        const cleared = await driver.evaluateInTab<boolean>(
          page.url,
          `window.vivarcdiLabMark !== true && document.cookie === '' && localStorage.length === 0`,
        );
        if (!cleared) {
          throw new Error('the page kept its cookie or its local storage after Clear site data');
        }
      });
    } finally {
      await closeSiteControls(driver).catch(() => undefined);
      await page.close();
    }
  },
};

export default scenario;
