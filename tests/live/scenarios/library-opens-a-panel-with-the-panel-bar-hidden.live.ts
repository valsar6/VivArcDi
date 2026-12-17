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
const SETTLE_MS = 400;
const ACTIVE_BUTTON = '--activeButton';
const FRAME = 'new Promise((resolve) => requestAnimationFrame(resolve))';
const COUNTED_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;
const INPUT_COUNTS = '__vivarcdiLiveInputCounts';
const INPUT_LISTENER = '__vivarcdiLiveInputListener';
const EVENTS_SOURCE = `[${COUNTED_EVENTS.map((type) => quoteForJavaScriptSource(type)).join(', ')}]`;

type CountedEvent = (typeof COUNTED_EVENTS)[number];
type InputCounts = Record<CountedEvent, number>;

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

interface MenuWait {
  open: boolean;
  appeared: boolean;
  expanded: string | null;
}

type MenuAttempt = { opened: true } | { opened: false; counts: InputCounts; error: Error };

const menuItem = (name: string): string => `${MENU} button[data-vivarcdi-menu-item="${name}"]`;

const documentOrigin = (driver: Driver): Promise<number> => driver.evaluate<number>('performance.timeOrigin');

const inputCountsText = (counts: InputCounts): string =>
  COUNTED_EVENTS.map((type) => `${type} ${counts[type]}`).join(', ');

async function startInputCount(driver: Driver): Promise<void> {
  await driver.evaluate(`(() => {
    const counts = {};
    for (const type of ${EVENTS_SOURCE}) counts[type] = 0;
    const listener = (event) => { counts[event.type] += 1; };
    window[${quoteForJavaScriptSource(INPUT_COUNTS)}] = counts;
    window[${quoteForJavaScriptSource(INPUT_LISTENER)}] = listener;
    for (const type of ${EVENTS_SOURCE}) document.addEventListener(type, listener, true);
  })()`);
}

async function stopInputCount(driver: Driver): Promise<InputCounts> {
  return driver.evaluate<InputCounts>(`(() => {
    const listener = window[${quoteForJavaScriptSource(INPUT_LISTENER)}];
    for (const type of ${EVENTS_SOURCE}) document.removeEventListener(type, listener, true);
    const counts = window[${quoteForJavaScriptSource(INPUT_COUNTS)}];
    delete window[${quoteForJavaScriptSource(INPUT_LISTENER)}];
    delete window[${quoteForJavaScriptSource(INPUT_COUNTS)}];
    return counts;
  })()`);
}

async function clickCounting(driver: Driver): Promise<InputCounts> {
  await startInputCount(driver);
  try {
    await driver.click(LIBRARY);
  } catch (error) {
    await stopInputCount(driver);
    throw error;
  }
  return stopInputCount(driver);
}

async function clickAndExpect(driver: Driver): Promise<MenuAttempt> {
  const counts = await clickCounting(driver);
  try {
    await expectMenu(driver);
    return { opened: true };
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    return { opened: false, counts, error: failure };
  }
}

async function clickOnReloadedDocument(driver: Driver): Promise<void> {
  try {
    await driver.waitForElement(MARK);
    await driver.waitForElement(LIBRARY);
    await clickCounting(driver);
    await expectMenu(driver);
  } catch (error) {
    const message = `the window document reloaded and the second click on ${LIBRARY} opened nothing: ${String(error)}`;
    throw new Error(message, { cause: error });
  }
}

async function clickWithoutDelivery(driver: Driver, first: InputCounts): Promise<void> {
  await driver.waitForElement(MARK);
  await driver.waitForElement(LIBRARY);
  const second = await clickAndExpect(driver);
  if (second.opened) {
    return;
  }
  const message = `the input was not delivered both times: the first click ${inputCountsText(first)}, the second click ${inputCountsText(second.counts)}`;
  throw new Error(message, { cause: second.error });
}

async function openLibraryMenu(driver: Driver): Promise<void> {
  const origin = await documentOrigin(driver);
  const first = await clickAndExpect(driver);
  if (first.opened) {
    return;
  }
  if ((await documentOrigin(driver)) !== origin) {
    await clickOnReloadedDocument(driver);
    return;
  }
  if (first.counts.mousedown > 0) {
    const message = `${first.error.message}; the input reached the page: ${inputCountsText(first.counts)}`;
    throw new Error(message, { cause: first.error });
  }
  await clickWithoutDelivery(driver, first.counts);
}

const boxOf = (selector: string): string =>
  `(() => { const box = document.querySelector(${quoteForJavaScriptSource(selector)})?.getBoundingClientRect();
    return box ? [box.x, box.y, box.width, box.height].join(',') : null; })()`;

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

async function expectNoMenuAndStillButton(driver: Driver): Promise<void> {
  if (await driver.exists(MENU)) {
    throw new Error('the Library menu is open before the first click');
  }
  const deadline = Date.now() + WAIT_MS;
  let previous = await driver.evaluate<string | null>(boxOf(LIBRARY));
  while (true) {
    await driver.evaluate(FRAME);
    const current = await driver.evaluate<string | null>(boxOf(LIBRARY));
    if (current !== null && current === previous) {
      return;
    }
    if (Date.now() > deadline) {
      throw new Error(`the Library button is not at rest: its box went from ${JSON.stringify(previous)} to ${JSON.stringify(current)}`);
    }
    previous = current;
  }
}

async function expectMenu(driver: Driver): Promise<void> {
  const wait = await driver.evaluate<MenuWait>(`(async () => {
    const menu = ${quoteForJavaScriptSource(MENU)};
    const button = ${quoteForJavaScriptSource(LIBRARY)};
    let appeared = document.querySelector(menu) !== null;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && (node.matches(menu) || node.querySelector(menu) !== null)) appeared = true;
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    try {
      const deadline = Date.now() + ${WAIT_MS};
      while (document.querySelector(menu) === null && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, ${POLL_MS}));
      }
      return {
        open: document.querySelector(menu) !== null,
        appeared,
        expanded: document.querySelector(button)?.getAttribute('aria-expanded') ?? null,
      };
    } finally {
      observer.disconnect();
    }
  })()`);
  if (!wait.open) {
    throw new Error(`the Library menu did not open; it appeared at some point: ${wait.appeared ? 'yes' : 'no'}, the button says aria-expanded ${JSON.stringify(wait.expanded)}`);
  }
  if (wait.expanded !== 'true') {
    throw new Error(`the Library menu is open, but the Library button says aria-expanded ${JSON.stringify(wait.expanded)}`);
  }
}

async function chooseFromLibrary(driver: Driver, name: string, open: boolean): Promise<void> {
  const item = menuItem(name);
  await openLibraryMenu(driver);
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

const settleSignature = (choice: PanelChoice): string => `(() => {
  const container = document.querySelector(${quoteForJavaScriptSource(CONTAINER)});
  const panel = document.querySelector(${quoteForJavaScriptSource(choice.panel)});
  const list = panel?.querySelector('.VivaldiList');
  const button = document.querySelector(${quoteForJavaScriptSource(`${PANEL_BAR} button[data-name="${choice.name}"]`)});
  const round = (box) => (box ? [box.width, box.height].map((value) => Math.round(value * 10) / 10).join('x') : 'absent');
  const active = button ? getComputedStyle(button).getPropertyValue(${quoteForJavaScriptSource(ACTIVE_BUTTON)}).trim() : 'nobutton';
  return [container?.className ?? 'absent', round(container?.getBoundingClientRect()), round(panel?.getBoundingClientRect()), round(list?.getBoundingClientRect()), active].join(' | ');
})()`;

async function waitSettled(driver: Driver, choice: PanelChoice): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  let signature = await driver.evaluate<string>(settleSignature(choice));
  let since = Date.now();
  while (Date.now() - since < SETTLE_MS) {
    if (Date.now() > deadline) {
      throw new Error(`the panel ${choice.name} did not settle within ${WAIT_MS} ms: ${signature}`);
    }
    await driver.evaluate(FRAME);
    const current = await driver.evaluate<string>(settleSignature(choice));
    if (current !== signature) {
      signature = current;
      since = Date.now();
    }
  }
}

async function openAndClose(driver: Driver, choice: PanelChoice): Promise<void> {
  try {
    await chooseFromLibrary(driver, choice.name, false);
    await expectWidths(driver, choice, isOpen, `choosing ${choice.name} did not open its panel at its own width`);
    await waitSettled(driver, choice);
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
    await expectNoMenuAndStillButton(driver);
    await openAndClose(driver, bookmarks);
    await openAndClose(driver, web);
  },
};

export default scenario;
