import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { onWebPageWithFixture, WEB_PAGE } from './lighthousePanel.js';
import { clickInPanel, expectClosed, PANEL_MENU, pageAction } from './panelActions.js';
import { closeSiteControls, expectThat, openSiteControls } from './siteControls.js';

const SHARED = 'globalThis.vivarcdiLabShared';
const MAILTO = `new Promise((resolve) => chrome.tabs.query({}, (tabs) =>
  resolve(tabs.filter((tab) => (tab.pendingUrl || tab.url || '').startsWith('mailto:')).map((tab) => tab.id))))`;

const defineShare = (driver: Driver, value: string): Promise<unknown> =>
  driver.evaluate(`(Object.defineProperty(navigator, 'share', { configurable: true, value: ${value} }), true)`);

async function withSheet(driver: Driver): Promise<void> {
  await defineShare(driver, `async (data) => { ${SHARED} = data; }`);
  await openSiteControls(driver);
  await clickInPanel(driver, pageAction('share'));
  await expectThat(driver, `${SHARED}?.url === ${quoteForJavaScriptSource(WEB_PAGE)} && ${SHARED}.title !== ''`, 'Share did not hand the title and the address to the share sheet');
  await expectClosed(driver, 'the panel stays open once the share sheet was asked for');
}

async function openFallback(driver: Driver, item: 'copy-link' | 'email'): Promise<void> {
  await openSiteControls(driver);
  await clickInPanel(driver, pageAction('share'));
  await clickInPanel(driver, `${PANEL_MENU} button[data-vivarcdi-item="${item}"]`);
  await expectClosed(driver, `the panel stays open after ${item}`);
}

async function withoutSheet(driver: Driver): Promise<void> {
  await defineShare(driver, 'undefined');
  await driver.evaluate(`navigator.clipboard.writeText('').then(() => true)`);
  await openFallback(driver, 'copy-link');
  await expectThat(driver, `navigator.clipboard.readText().then((text) => text === ${quoteForJavaScriptSource(WEB_PAGE)})`, 'Copy link of the Share menu did not put the address on the clipboard');
  await openFallback(driver, 'email');
  await expectThat(driver, `${MAILTO}.then((ids) => ids.length > 0)`, 'Send by email of the Share menu did not open a mailto tab');
  await driver.evaluate(`${MAILTO}.then((ids) => chrome.tabs.remove(ids)).then(() => true)`);
}

const scenario: Scenario = {
  name: 'share hands the page to the system or offers copy and email',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      driver.note(`navigator.share of this system: ${await driver.evaluate<string>('typeof navigator.share')}`);
      try {
        await withSheet(driver);
        await closeSiteControls(driver);
        await withoutSheet(driver);
      } finally {
        await driver.evaluate(`(delete navigator.share, true)`);
      }
    }),
};

export default scenario;
