import { setTimeout as sleep } from 'node:timers/promises';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TOLERANCE } from './column.js';

const MARK = '#browser[data-vivarcdi-single-column]';
const PANEL_BAR = '#panels #switch';
const LIBRARY = 'button[data-vivarcdi-library]';
const MENU = '[data-vivarcdi-bottom-menu="library"]';
const CONTAINER = '#panels-container';
const BOOKMARKS_PANEL = '.panel.panel-bookmarks';
const WEB_PANEL = '.panel.webpanel.visible';
const WEB_VIEW = `${WEB_PANEL} webview`;
const WAIT_MS = 10_000;
const POLL_MS = 100;

interface PanelChoice {
  name: string;
  panel: string;
  content: string;
}

interface Widths {
  state: string;
  container: number;
  panel: number | null;
  content: boolean;
}

const menuItem = (name: string): string => `${MENU} button[data-vivarcdi-menu-item="${name}"]`;

const widthOf = (selector: string): string =>
  `document.querySelector(${quoteForJavaScriptSource(selector)})?.getBoundingClientRect().width ?? null`;

async function readWidths(driver: Driver, choice: PanelChoice): Promise<Widths> {
  return driver.evaluate<Widths>(`(() => ({
    state: document.querySelector(${quoteForJavaScriptSource(CONTAINER)})?.className ?? 'absent',
    container: ${widthOf(CONTAINER)},
    panel: ${widthOf(choice.panel)},
    content: document.querySelector(${quoteForJavaScriptSource(choice.content)}) !== null,
  }))()`);
}

const isOpen = ({ state, container, panel, content }: Widths): boolean =>
  state.split(' ').includes('expanded') && content && panel !== null && panel > 0 && Math.abs(container - panel) <= TOLERANCE;

const isClosed = ({ state, container }: Widths): boolean => state.split(' ').includes('icons') && Math.round(container) === 0;

async function expectWidths(driver: Driver, choice: PanelChoice, accepted: (widths: Widths) => boolean, failure: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  let widths = await readWidths(driver, choice);
  while (!accepted(widths)) {
    if (Date.now() > deadline) {
      throw new Error(`${failure}: ${CONTAINER} is "${widths.state}", ${widths.container} px wide, panel ${widths.panel ?? 'absent'} px, ${choice.content} ${widths.content ? 'present' : 'absent'}`);
    }
    await sleep(POLL_MS);
    widths = await readWidths(driver, choice);
  }
}

async function expectHiddenBar(driver: Driver): Promise<void> {
  await driver.waitForElement(PANEL_BAR);
  const width = await driver.evaluate<number>(widthOf(PANEL_BAR));
  if (width !== 0) {
    throw new Error(`the panel bar is not hidden: ${PANEL_BAR} is ${width} px wide`);
  }
}

async function chooseFromLibrary(driver: Driver, name: string, open: boolean): Promise<void> {
  const item = menuItem(name);
  await driver.click(LIBRARY);
  await driver.waitForElement(item);
  const checked = await driver.evaluate<boolean>(`(() => {
    const element = document.querySelector(${quoteForJavaScriptSource(item)});
    element.scrollIntoView({ block: 'nearest' });
    return element.getAttribute('aria-checked') === 'true';
  })()`);
  if (checked !== open) {
    throw new Error(`the item ${name} is ${checked ? '' : 'not '}marked while its panel is ${open ? 'open' : 'closed'}`);
  }
  await driver.click(item);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(MENU)}) === null`);
}

async function closeLeftover(driver: Driver, button: string): Promise<void> {
  if (await driver.exists(MENU)) {
    await driver.press('Escape');
  }
  await driver.evaluate(`(() => {
    const container = document.querySelector(${quoteForJavaScriptSource(CONTAINER)});
    const button = document.querySelector(${quoteForJavaScriptSource(button)});
    if (!container?.classList.contains('expanded') || !button) return;
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent;
      button.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, view: window, button: 0 }));
    }
  })()`);
}

async function openAndClose(driver: Driver, choice: PanelChoice): Promise<void> {
  try {
    await chooseFromLibrary(driver, choice.name, false);
    await expectWidths(driver, choice, isOpen, `choosing ${choice.name} did not open its panel at its own width`);
    await chooseFromLibrary(driver, choice.name, true);
    await expectWidths(driver, choice, isClosed, `choosing ${choice.name} again did not close its panel to 0 px`);
  } finally {
    await closeLeftover(driver, `${PANEL_BAR} button[data-name="${choice.name}"]`);
  }
}

async function firstWebPanel(driver: Driver): Promise<string> {
  const buttons = driver.selector('webPanelButton');
  await driver.waitForElement(buttons);
  return driver.evaluate<string>(`document.querySelector(${quoteForJavaScriptSource(buttons)}).getAttribute('data-name')`);
}

const scenario: Scenario = {
  name: 'library opens a panel with the panel bar hidden',
  spec: '097',
  run: async (driver) => {
    await driver.waitForElement(MARK);
    await driver.waitForElement(LIBRARY);
    await expectHiddenBar(driver);
    const bookmarks = { name: 'PanelBookmarks', panel: BOOKMARKS_PANEL, content: BOOKMARKS_PANEL };
    const web = { name: await firstWebPanel(driver), panel: WEB_PANEL, content: WEB_VIEW };
    await expectWidths(driver, bookmarks, isClosed, 'with no panel open the container is not 0 px wide');
    await openAndClose(driver, bookmarks);
    await openAndClose(driver, web);
  },
};

export default scenario;
