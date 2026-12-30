import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import { ADDRESS_INPUT, ROW_TOLERANCE, SEARCH_ICON, failOn, isDrawn, typeForSuggestions } from './openAddress.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';

const BADGE = `${PANEL} .SiteInfoButton`;
const WARNING = `${BADGE}:is(.warning, .insecure)`;
const RESTING_WARNING = `${TAB_BAR_FIELD} .SiteInfoButton:is(.warning, .insecure)`;
const BADGE_TEXT = `${WARNING} .button-badge`;
const BADGE_SIZE = 22;

function addressLeft(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`(() => {
    const input = document.querySelector(${quoteForJavaScriptSource(ADDRESS_INPUT)});
    return input.getBoundingClientRect().left + parseFloat(getComputedStyle(input).paddingLeft);
  })()`);
}

async function warningProblems(driver: Driver): Promise<string[]> {
  if (!(await isDrawn(driver, WARNING))) {
    return ["Vivaldi's warning is not visible"];
  }
  const problems: string[] = [];
  const badge = await rectOf(driver, WARNING);
  const width = badge.right - badge.left;
  if (Math.abs(width - BADGE_SIZE) > ROW_TOLERANCE) {
    problems.push(`the warning is ${width.toFixed(1)} px wide, not ${BADGE_SIZE}`);
  }
  const text = await addressLeft(driver);
  if (badge.right > text) {
    problems.push(`the warning ends at ${badge.right.toFixed(1)}, over the address that starts at ${text.toFixed(1)}`);
  }
  if (await isDrawn(driver, BADGE_TEXT)) {
    problems.push('the warning shows its text');
  }
  if (await isDrawn(driver, SEARCH_ICON)) {
    problems.push('the search icon is drawn beside the warning');
  }
  return problems;
}

async function editedProblems(driver: Driver): Promise<string[]> {
  await typeForSuggestions(driver);
  const problems: string[] = [];
  if (await driver.exists(WARNING)) {
    problems.push('Vivaldi still warns while another address is typed');
  }
  if (!(await isDrawn(driver, SEARCH_ICON))) {
    problems.push('the search icon is not drawn');
  }
  return problems;
}

function badgeState(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(async () => {
    const found = [...document.querySelectorAll('.SiteInfoButton')].map((node) => {
      const key = Object.keys(node).find((name) => name.startsWith('__reactFiber'));
      let fiber = node[key];
      while (fiber && !(fiber.memoizedProps && 'sslState' in fiber.memoizedProps)) fiber = fiber.return;
      const props = fiber?.memoizedProps ?? {};
      const picked = Object.fromEntries(['sslState', 'isLoading', 'isLocal', 'isEditingUrl', 'isInternal', 'isUrlEmpty', 'pageId', 'url'].map((name) => [name, props[name]]));
      return { className: String(node.className), ...picked };
    });
    const tabs = (await chrome.tabs.query({ currentWindow: true })).map(({ id, url, status, active }) => ({ id, url, status, active }));
    return JSON.stringify({ found, tabs, focus: document.activeElement?.tagName });
  })()`);
}

const scenario: Scenario = {
  name: 'the open address shows the warning of an insecure page',
  spec: '082',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        try {
          await driver.waitForElement(RESTING_WARNING).catch(async (error: unknown) => {
            throw new Error(`${await badgeState(driver)} | ${String(error)}`, { cause: error });
          });
          console.log(`PROBE warning present: ${await badgeState(driver)}`);
          await openPanel(driver);
          failOn(await warningProblems(driver), 'the open address of an http page');
          failOn(await editedProblems(driver), 'the open address with text typed');
        } finally {
          await closePanel(driver);
        }
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
