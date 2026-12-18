import type { Driver } from '../../../scripts/live/Driver.js';
import { LAB_WINDOW_SIZE } from '../../../scripts/live/LabWindow.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { installedFixture } from './siteControls.js';

const BOOTED = '[data-vivarcdi-space-header]';
const MARK = 'about:blank#112-restart';
const WINDOW_SIZE = 'JSON.stringify({ width: window.innerWidth, height: window.innerHeight })';
const PINNED_MARK = `chrome.tabs.query({ pinned: true }).then((all) => all.some((tab) => (tab.url || tab.pendingUrl || '').startsWith(${JSON.stringify(MARK)})))`;
const TAB_STATE = `chrome.tabs.query({}).then((all) => JSON.stringify(all.map((tab) => ({ pinned: tab.pinned, url: tab.url || tab.pendingUrl || '' }))))`;
const TOOLBAR = `new Promise((resolve) => vivaldi.extensionActionUtils.getToolbarExtensions((all) => resolve(all.map((item) => item.id))))`;

interface Size {
  width: number;
  height: number;
}

async function expectThat(driver: Driver, expression: string, problem: string): Promise<void> {
  await driver.waitFor(expression).catch(() => Promise.reject(new Error(problem)));
}

async function checkPinnedTab(driver: Driver): Promise<void> {
  const state = await driver.evaluate<string>(TAB_STATE).catch(() => 'unreadable');
  await expectThat(driver, PINNED_MARK, `the pinned tab is gone after the restart; tabs now: ${state}`);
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
  await expectThat(driver, `${TOOLBAR}.then((ids) => ids.includes(${JSON.stringify(fixtureId)}))`, 'the toolbar pins were not applied again: the fixture extension is not on the toolbar');
}

const scenario: Scenario = {
  name: 'the lab restarts Vivaldi on the same profile',
  spec: '112',
  run: async (first, lab) => {
    let driver = first;
    await first.evaluate(`(async () => {
      const tab = await chrome.tabs.create({ url: ${JSON.stringify(MARK)}, active: false });
      await chrome.tabs.update(tab.id, { pinned: true });
      return tab.id;
    })()`);
    const fixture = await installedFixture(first);
    try {
      await expectThat(first, PINNED_MARK, 'the tab was not pinned before the restart');
      driver = await lab.restart();
      await expectThat(driver, `document.querySelector(${JSON.stringify(BOOTED)}) !== null`, 'the payload did not boot again: no VivArcDi element in the new window');
      await checkWindowSize(driver);
      await checkToolbarPins(driver, fixture?.id ?? null);
      await checkPinnedTab(driver);
    } finally {
      await driver.evaluate(`chrome.tabs.query({}).then((all) => all.filter((tab) => (tab.url || tab.pendingUrl || '').startsWith(${JSON.stringify(MARK)})).map((tab) => chrome.tabs.remove(tab.id)))`).catch(() => undefined);
    }
  },
};

export default scenario;
