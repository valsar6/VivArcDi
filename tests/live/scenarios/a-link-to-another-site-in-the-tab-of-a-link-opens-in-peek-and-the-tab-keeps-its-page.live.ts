import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { OPEN_ATTRIBUTE } from '../../../src/modules/peek/Peek.js';
import { closeLinkTabs, openLinkTab, tabsOfBookmark } from './linkTabs.js';
import { startLinkSite } from './linkSite.js';
import { createSavedTab, removeSavedTab, WAIT_MS } from './savedTab.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const PEEK_PAGE = '.vivarcdi-peek-page';
const ATTEMPTS = 40;
const ATTEMPT_PAUSE_MS = 500;

const CLICK_ELSEWHERE = `(() => {
  const link = document.querySelector('#elsewhere');
  if (link === null) {
    return false;
  }
  link.addEventListener('click', (event) => event.preventDefault(), { once: true });
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, button: 0 }));
  return true;
})()`;

async function clickElsewhereUntilOpen(driver: Driver): Promise<void> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    await driver.evaluateInTab<boolean>('/links', CLICK_ELSEWHERE).catch(() => false);
    if (await driver.exists(`[${OPEN_ATTRIBUTE}]`)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, ATTEMPT_PAUSE_MS));
  }
  throw new Error('a link to another site in the tab of a link did not open a Peek');
}

const scenario: Scenario = {
  name: 'a link to another site in the tab of a link opens in Peek and the tab keeps its page',
  spec: '009',
  run: async (driver) => {
    const site = await startLinkSite();
    const saved = await createSavedTab(driver, `${site.origin}/links`);
    try {
      await openLinkTab(driver, saved, `${site.origin}/links`);
      const before = await driver.evaluate<number>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.length)`);
      await clickElsewhereUntilOpen(driver);
      await driver.waitFor(`document.querySelector('[${OPEN_ATTRIBUTE}]') !== null && document.querySelector(${quoteForJavaScriptSource(PEEK_PAGE)}) !== null`, WAIT_MS);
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
