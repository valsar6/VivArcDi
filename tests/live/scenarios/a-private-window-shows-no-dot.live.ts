import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closePageTabs, COUNT_TITLE, PINNED_TILES, pinPage, startTitleSite, TILE_WAIT_MS, waitForDot, withUnreadDot } from './unreadDot.js';

const MARK = 'data-vivarcdi-unread';
const ACTIVE = 'data-vivarcdi-active';
const WATCH_MS = 1_000;
const WATCH_POLL_MS = 100;

const scenario: Scenario = {
  name: 'a private window shows no dot',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      try {
        const id = await pinPage(driver, site.page);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, `${PINNED_TILES} [data-vivarcdi-tile="${id}"]`, true);
        const window = await lab.privateWindow();
        try {
          const browser = quoteForJavaScriptSource(window.driver.selector('browser'));
          await window.driver
            .waitFor(`document.querySelector(${browser})?.hasAttribute('${ACTIVE}') === true`, TILE_WAIT_MS)
            .catch(() => Promise.reject(new Error('the payload does not run in the private window: #browser carries no data-vivarcdi-active')));
          const tab = await window.driver.evaluate<number>(`chrome.windows.getCurrent().then((current) => chrome.tabs.create({ windowId: current.id, url: ${quoteForJavaScriptSource(site.page)}, active: true })).then((created) => created.id)`);
          await window.driver
            .waitFor(`chrome.tabs.get(${tab}).then((found) => found.title === ${quoteForJavaScriptSource(COUNT_TITLE)})`, TILE_WAIT_MS)
            .catch(() => Promise.reject(new Error(`the tab ${tab} of the private window never took the title "${COUNT_TITLE}"`)));
          const marked = await window.driver.evaluate<string | null>(`(async () => {
            const end = Date.now() + ${WATCH_MS};
            for (;;) {
              const found = document.querySelector('[${MARK}]');
              if (found !== null) return found.tagName.toLowerCase() + ' ' + [...found.attributes].map((attribute) => attribute.name).join(' ');
              if (Date.now() >= end) return null;
              await new Promise((resolve) => setTimeout(resolve, ${WATCH_POLL_MS}));
            }
          })()`);
          if (marked !== null) {
            throw new Error(`the private window shows a dot while its tab ${tab} has the title "${COUNT_TITLE}": ${marked}`);
          }
        } finally {
          await window.close().catch(() => undefined);
        }
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        await site.close();
      }
    }),
};

export default scenario;
