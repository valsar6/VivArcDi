import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { BOOKMARK_BUTTON, BOOKMARK_PAGE } from './addressPopups.js';

const TAB_BAR_MARK = `${TAB_BAR_FIELD} .BookmarkButton`;
const MAIN_BAR_FIELD = '.toolbar-mainbar.toolbar-addressbar .UrlBar-AddressField';
const MAIN_BAR_MARK = `${MAIN_BAR_FIELD} .BookmarkButton`;
const MAIN_BAR_BUTTON = `${MAIN_BAR_MARK} .BookmarkButton-Button button`;
const WIDTH_TOLERANCE = 0.5;

interface MarkReading {
  width: number;
  height: number;
  display: string;
  visibility: string;
}

interface Reading {
  tabBarInDom: boolean;
  tabBarMark: MarkReading | null;
  tabBarButton: MarkReading | null;
  mainMark: MarkReading | null;
  mainButton: MarkReading | null;
  actionsInMain: boolean;
}

const READ_SOURCE = `(() => {
  const read = (css) => {
    const element = document.querySelector(css);
    if (!element) return null;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return { width: box.width, height: box.height, display: style.display, visibility: style.visibility };
  };
  return {
    tabBarInDom: document.querySelector(${JSON.stringify(TAB_BAR_FIELD)})?.querySelector('.BookmarkButton') != null,
    tabBarMark: read(${JSON.stringify(TAB_BAR_MARK)}),
    tabBarButton: read(${JSON.stringify(BOOKMARK_BUTTON)}),
    mainMark: read(${JSON.stringify(MAIN_BAR_MARK)}),
    mainButton: read(${JSON.stringify(MAIN_BAR_BUTTON)}),
    actionsInMain: document.querySelector(${JSON.stringify(`${MAIN_BAR_FIELD} [data-vivarcdi-address-actions]`)}) !== null,
  };
})()`;

function hiddenProblems(label: string, reading: MarkReading | null): string[] {
  if (reading === null) {
    return [`the ${label} is missing from the tab-bar field`];
  }
  const problems: string[] = [];
  if (Math.abs(reading.width) > WIDTH_TOLERANCE) {
    problems.push(`the ${label} of the tab-bar field is ${reading.width}px wide, not 0`);
  }
  if (reading.visibility !== 'hidden') {
    problems.push(`the ${label} of the tab-bar field has visibility ${JSON.stringify(reading.visibility)}, not hidden`);
  }
  if (reading.display === 'none') {
    problems.push(`the ${label} of the tab-bar field has display none, so its popup cannot show`);
  }
  return problems;
}

function changedMark(label: string, reading: MarkReading | null): string[] {
  if (reading === null) {
    return [];
  }
  const changed = reading.visibility === 'hidden' || Math.abs(reading.width) <= WIDTH_TOLERANCE;
  return changed ? [`the ${label} of the main bar changed: ${JSON.stringify(reading)}`] : [];
}

function mainProblems(reading: Reading): string[] {
  const actions = reading.actionsInMain ? ['the address actions are drawn in the main bar field'] : [];
  return [...actions, ...changedMark('bookmark wrapper', reading.mainMark), ...changedMark('bookmark button', reading.mainButton)];
}

const scenario: Scenario = {
  name: 'the bookmark button leaves the sidebar address bar',
  spec: '119',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await navigate(driver, BOOKMARK_PAGE);
      try {
        await driver.waitForElement(`${TAB_BAR_FIELD} .BookmarkButton`);
      } catch (error) {
        throw new Error('the tab-bar field has no native bookmark button on the page', { cause: error });
      }
      const reading = await driver.evaluate<Reading>(READ_SOURCE);
      if (!reading.tabBarInDom) {
        throw new Error('the tab-bar field has no native bookmark button in the DOM');
      }
      const problems = [...hiddenProblems('bookmark wrapper', reading.tabBarMark), ...hiddenProblems('bookmark button', reading.tabBarButton), ...mainProblems(reading)];
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
      if (reading.mainMark === null && reading.mainButton === null) {
        driver.note('the main bar has no address field bookmark button to compare');
      }
    });
  },
};

export default scenario;
