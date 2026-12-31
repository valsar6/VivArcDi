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
const PAGE = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>VivArcDi site data lab</title></head>
<body><p>This page keeps a cookie and a local storage entry for the site data dialog.</p></body>
</html>`;
const POLL_MS = 100;
const LOAD_WAIT_MS = 10_000;
const RELOAD_WAIT_MS = 10_000;

interface LabPage {
  url: string;
  close(): Promise<void>;
}

/**
 * Serves, on the loopback address, a plain page of its own origin, so that its cookie and storage start empty.
 *
 * @returns The address of the page and a way to stop the server.
 */
async function startPage(): Promise<LabPage> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const status = path === PAGE_PATH ? 200 : 404;
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }).end(status === 200 ? PAGE : '');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${PAGE_PATH}`,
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

async function waitForCleared(driver: Driver, url: string): Promise<void> {
  const deadline = Date.now() + RELOAD_WAIT_MS;
  let last = '';
  while (Date.now() < deadline) {
    try {
      const state = await driver.evaluateInTab<{ mark: boolean; cookie: string; stored: number }>(
        url,
        `({ mark: window.vivarcdiLabMark === true, cookie: document.cookie, stored: localStorage.length })`,
      );
      if (!state.mark && state.cookie === '' && state.stored === 0) return;
      last = JSON.stringify(state);
    } catch {
      last = 'the page was reloading';
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error(`the page did not reload with its cookie and local storage cleared: ${last}`);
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
        const empty = await driver.evaluate<boolean>(`(() => {
          const dialog = document.querySelector(${quoteForJavaScriptSource(SITE_DATA_DIALOG)});
          const clear = dialog?.querySelector('button[data-vivarcdi-site-data-clear]');
          const reason = dialog?.querySelector('[data-vivarcdi-site-data-reason]');
          return clear?.getAttribute('aria-disabled') === 'true' && reason?.textContent === 'Nothing stored for this site.' && reason.hasAttribute('hidden') === false;
        })()`);
        if (!empty) {
          throw new Error('the dialog does not show the empty state with Clear off after clearing');
        }
        await waitForCleared(driver, page.url);
        await closeSiteDataDialog(driver);
        await expectThat(
          driver,
          `document.querySelector(${quoteForJavaScriptSource(CONTROLS_PANEL)}) !== null && document.activeElement === document.querySelector(${quoteForJavaScriptSource(SITE_DATA_BUTTON)})`,
          'Escape closed the panel or did not return the focus to Cookies and site data',
        );
      });
    } finally {
      await closeSiteControls(driver).catch(() => undefined);
      await page.close();
    }
  },
};

export default scenario;
