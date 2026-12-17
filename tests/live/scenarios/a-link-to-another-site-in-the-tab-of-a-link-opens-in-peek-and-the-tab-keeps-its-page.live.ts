import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { OPEN_ATTRIBUTE } from '../../../src/modules/peek/Peek.js';
import { closeLinkTabs, openLinkTab, tabsOfBookmark } from './linkTabs.js';
import { startLinkSite } from './linkSite.js';
import { createSavedTab, removeSavedTab } from './savedTab.js';

const PEEK_LINKS = "globalThis[Symbol.for('vivarcdi.peek.links')] !== undefined";
const PEEK_PAGE = '.vivarcdi-peek-page';
const WAIT_MS = 10_000;
const POLL_MS = 100;

async function waitForPageScript(driver: Driver, suffix: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await driver.evaluateInTab<boolean>(suffix, PEEK_LINKS))) {
    if (Date.now() > deadline) {
      throw new Error('the Peek script never reached the page of the link');
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

const scenario: Scenario = {
  name: 'a link to another site in the tab of a link opens in Peek and the tab keeps its page',
  spec: '009',
  run: async (driver) => {
    const site = await startLinkSite();
    const saved = await createSavedTab(driver, `${site.origin}/links`);
    try {
      await openLinkTab(driver, saved, `${site.origin}/links`);
      await waitForPageScript(driver, '/links');
      const before = await driver.evaluate<number>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.length)`);
      await driver.clickInTab('/links', '#elsewhere');
      await driver.waitFor(`document.querySelector('[${OPEN_ATTRIBUTE}]') !== null && document.querySelector(${JSON.stringify(PEEK_PAGE)}) !== null`, WAIT_MS);
      const peeked = await driver.evaluate<string>(`document.querySelector(${JSON.stringify(PEEK_PAGE)}).src`);
      if (peeked !== `${site.elsewhere}/elsewhere`) {
        throw new Error(`Peek shows ${peeked}, not the page the link points to`);
      }
      const tabs = await tabsOfBookmark(driver, saved.bookmarkId);
      const count = await driver.evaluate<number>(`chrome.tabs.query({ currentWindow: true }).then((all) => all.length)`);
      if (tabs.length !== 1 || !tabs[0]?.url.startsWith(`${site.origin}/links`) || count !== before) {
        throw new Error(`the tab of the link did not keep its page or a tab was added: ${JSON.stringify(tabs)}, ${count} tabs for ${before} before`);
      }
    } finally {
      await closeLinkTabs(driver, saved.bookmarkId);
      await removeSavedTab(driver, saved);
      await site.close();
    }
  },
};

export default scenario;
