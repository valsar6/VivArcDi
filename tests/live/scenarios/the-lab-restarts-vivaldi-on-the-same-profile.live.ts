import type { Driver } from '../../../scripts/live/Driver.js';
import { LAB_WINDOW_SIZE } from '../../../scripts/live/LabWindow.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { selectWorkspace } from './narrowBar.js';
import { installedFixture } from './siteControls.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const BOOTED = '[data-vivarcdi-space-header]';
const MARK = 'about:blank#112-restart';
const WINDOW_SIZE = 'JSON.stringify({ width: window.innerWidth, height: window.innerHeight })';
const PINNED_MARK = `chrome.tabs.query({ pinned: true }).then((all) => all.some((tab) => (tab.url || tab.pendingUrl || '').startsWith(${quoteForJavaScriptSource(MARK)})))`;
const MARK_LOADED = `chrome.tabs.query({ pinned: true }).then((all) => all.some((tab) => (tab.url || '').startsWith(${quoteForJavaScriptSource(MARK)}) && tab.status === 'complete'))`;
const CLOSE_MARK = `chrome.tabs.query({}).then((all) => Promise.all(all.filter((tab) => (tab.url || tab.pendingUrl || '').startsWith(${quoteForJavaScriptSource(MARK)})).map((tab) => chrome.tabs.remove(tab.id))))`;
/** How long the pinned tab may take to load: a background tab may never load, so the tab is created active. */
const LOAD_WAIT_MS = 15_000;
const TOOLBAR = `new Promise((resolve) => vivaldi.extensionActionUtils.getToolbarExtensions((all) => resolve(all.map((item) => item.id))))`;

interface Size {
  width: number;
  height: number;
}

async function expectThat(driver: Driver, expression: string, problem: string): Promise<void> {
  await driver.waitFor(expression).catch(() => Promise.reject(new Error(problem)));
}

async function pinMarkTab(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const tab = await chrome.tabs.create({ url: ${JSON.stringify(MARK)}, active: true });
    await chrome.tabs.update(tab.id, { pinned: true });
    return tab.id;
  })()`);
  await driver.waitFor(MARK_LOADED, LOAD_WAIT_MS).catch(() => Promise.reject(new Error('the pinned tab did not finish loading before the restart')));
}

async function checkWindowSize(driver: Driver): Promise<void> {
  const size = JSON.parse(await driver.evaluate<string>(WINDOW_SIZE)) as Size;
  if (size.width !== LAB_WINDOW_SIZE.width || size.height !== LAB_WINDOW_SIZE.height) {
    throw new Error(`the window size was not applied again: expected ${LAB_WINDOW_SIZE.width}x${LAB_WINDOW_SIZE.height}, got ${size.width}x${size.height}`);
  }
}

async function checkToolbarPins(driver: Driver, fixtureId: string | null): Promise<void> {
  if (fixtureId === null) {
    driver.note('restart scenario: no fixture extension in the lab, the toolbar pins were not checked');
    return;
  }
  await expectThat(driver, `${TOOLBAR}.then((ids) => ids.includes(${quoteForJavaScriptSource(fixtureId)}))`, 'the toolbar pins were not applied again: the fixture extension is not on the toolbar');
}

const scenario: Scenario = {
  name: 'the lab restarts Vivaldi on the same profile',
  spec: '112',
  run: async (first, lab) => {
    let driver = first;
    const fixture = await installedFixture(first);
    try {
      await pinMarkTab(first);
      driver = await lab.restart();
      await expectThat(driver, `document.querySelector(${JSON.stringify(BOOTED)}) !== null`, 'the payload did not boot again: no VivArcDi element in the new window');
      await checkWindowSize(driver);
      await checkToolbarPins(driver, fixture?.id ?? null);
      await expectThat(driver, PINNED_MARK, 'the pinned tab is gone after the restart');
    } finally {
      await driver.evaluate(CLOSE_MARK).catch(() => undefined);
      await selectWorkspace(driver, null).catch((error: unknown) => driver.note(`restart scenario: could not leave the workspace: ${String(error)}`));
    }
  },
};

export default scenario;
