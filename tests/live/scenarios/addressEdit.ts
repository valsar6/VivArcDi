import type { Driver } from '../../../scripts/live/Driver.js';
import { TAB_BAR_FIELD } from './addressActions.js';
import { hoverNarrowBar, rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { TOLERANCE } from './column.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const PANEL = '[data-vivarcdi-popup="address"]';
export const INFO = '[data-vivarcdi-address-edit-info]';

const TAB_BAR_INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const OPEN_PANEL = '[data-vivarcdi-popup="address"][data-vivarcdi-popup-state="open"]';
const OPEN_WAIT_MS = 3000;
const GONE_WAIT_MS = 3000;
const ANIMATION_MS = 300;
const TYPED_WAIT_MS = 3000;
const TYPED_STEADY_MS = 500;
const TYPED_POLL_MS = 100;
const GRID = 5;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const FOCUS_FIELD = `document.querySelector(${JSON.stringify(TAB_BAR_INPUT)})?.focus()`;
const BLUR_FIELD = '(document.activeElement instanceof HTMLElement ? document.activeElement : null)?.blur()';
const FOCUS_WAIT_MS = 1000;
const REFOCUS_GAP_MS = 300;

async function focusField(driver: Driver, waitMs: number): Promise<void> {
  await driver.evaluate(FOCUS_FIELD);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(PANEL)})`, waitMs);
}

export interface PanelPlace {
  panel: Rect;
  pill: Rect;
}

/**
 * Opens the address panel with a real click on the native input, as a person does. In a narrow or compact
 * bar the pointer goes onto the bar first, so it expands and the pill is clickable.
 *
 * @param driver The lab driver.
 * @returns The resting rect of the pill, taken before the click, because focus moves the field.
 * @throws {Error} When the panel does not open.
 */
async function settlePanel(driver: Driver): Promise<void> {
  await driver.waitForElement(OPEN_PANEL).catch(() => undefined);
  await pause(ANIMATION_MS);
}

export async function openPanel(driver: Driver): Promise<Rect> {
  await hoverNarrowBar(driver);
  const pill = await rectOf(driver, TAB_BAR_FIELD);
  await driver.click(TAB_BAR_INPUT);
  try {
    await driver.waitForElement(PANEL);
  } catch {
    throw new Error(`the address edit panel did not open after a click on the address field (${PANEL})`);
  }
  await settlePanel(driver);
  return pill;
}

/**
 * Opens the panel by focusing the address field, for a placement where the field cannot be clicked (the bottom
 * bar): the activation is Vivaldi's own focus, the same path as its focus shortcut. On 8.3 the first focus
 * right after a native popup closes does not open the panel, while the next one does, so a focus that does not
 * open the panel is given back and tried once more.
 *
 * @param driver The lab driver.
 * @returns The resting rect of the pill.
 * @throws {Error} When the panel does not open.
 */
export async function openPanelByFocus(driver: Driver): Promise<Rect> {
  const pill = await rectOf(driver, TAB_BAR_FIELD);
  try {
    await focusField(driver, FOCUS_WAIT_MS);
  } catch {
    await driver.evaluate(BLUR_FIELD);
    await pause(REFOCUS_GAP_MS);
    await focusField(driver, OPEN_WAIT_MS).catch(() => {
      throw new Error(`the address edit panel did not open on the focused address field (${PANEL})`);
    });
  }
  await settlePanel(driver);
  return pill;
}

/**
 * @param driver The lab driver.
 * @param pill The resting pill rect, taken before the click.
 * @returns The rect of the open panel and the resting pill.
 */
export async function panelPlace(driver: Driver, pill: Rect): Promise<PanelPlace> {
  return { panel: await rectOf(driver, PANEL), pill };
}

/**
 * Types text into the focused field with one real key event per character.
 *
 * @param driver The lab driver.
 * @param text The characters to send, in order.
 */
export async function typeText(driver: Driver, text: string): Promise<void> {
  for (const character of text) {
    await driver.press(character);
  }
}

interface TypedField {
  value: string;
  start: number;
  end: number;
}

function typedField(driver: Driver): Promise<TypedField> {
  return driver.evaluate<TypedField>(`(() => {
    const input = document.querySelector(${JSON.stringify(TAB_BAR_INPUT)});
    return { value: input?.value ?? '', start: input?.selectionStart ?? 0, end: input?.selectionEnd ?? 0 };
  })()`);
}

function hasSelectedSuffix({ value, start, end }: TypedField, text: string): boolean {
  return start < end && end === value.length && value.slice(0, start) === text;
}

/**
 * Waits until the address field reads exactly the typed text. Vivaldi's inline autocomplete may append, from
 * the history of the profile, a suffix that stays selected; Delete drops it. The text must then hold, because
 * the suffix can arrive after the last key.
 *
 * @param driver The lab driver.
 * @param text The text typed into the field.
 * @throws {Error} When the field does not settle on the text.
 */
export async function settleTypedText(driver: Driver, text: string): Promise<void> {
  const deadline = Date.now() + TYPED_WAIT_MS;
  let steadySince: number | null = null;
  while (steadySince === null || Date.now() - steadySince < TYPED_STEADY_MS) {
    const field = await typedField(driver);
    const { value } = field;
    if (hasSelectedSuffix(field, text)) {
      await driver.press('Delete');
    }
    steadySince = value === text ? (steadySince ?? Date.now()) : null;
    if (steadySince === null && Date.now() > deadline) {
      throw new Error(`the address field reads ${JSON.stringify(value)} instead of ${JSON.stringify(text)}`);
    }
    await pause(TYPED_POLL_MS);
  }
}

/**
 * Takes a 5 by 5 grid of points inside an element, inset by the largest corner radius plus 2 px, and counts
 * those where the element at the point is the element or one of its descendants: the generalisation of
 * {@link import('./addressPopups.js').popupGrid} to any selector.
 *
 * @param driver The lab driver.
 * @param css Selector of the element.
 * @returns The hits and the total, both 0 when nothing matches.
 */
export async function gridHits(driver: Driver, css: string): Promise<{ hits: number; total: number }> {
  return driver.evaluate<{ hits: number; total: number }>(`(() => {
    const element = document.querySelector(${JSON.stringify(css)});
    if (!element) return { hits: 0, total: 0 };
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const radii = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((corner) => parseFloat(style['border' + corner + 'Radius']) || 0);
    const inset = Math.ceil(Math.max(...radii)) + 2;
    let hits = 0;
    let total = 0;
    for (let row = 0; row < ${GRID}; row++) {
      for (let col = 0; col < ${GRID}; col++) {
        const x = box.left + inset + ((box.width - 2 * inset) * col) / (${GRID} - 1);
        const y = box.top + inset + ((box.height - 2 * inset) * row) / (${GRID} - 1);
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('[data-vivarcdi-popup-close]')) continue;
        total++;
        if (hit && element.contains(hit)) hits++;
      }
    }
    return { hits, total };
  })()`);
}

/**
 * @param driver The lab driver.
 * @param css Selector of the element.
 * @returns Its `style` attribute, or the empty string when it has none.
 */
export async function styleOf(driver: Driver, css: string): Promise<string> {
  return driver.evaluate<string>(`document.querySelector(${JSON.stringify(css)})?.getAttribute('style') ?? ''`);
}

/**
 * @param driver The lab driver.
 * @returns The height of the toolbar that holds the field, or -1 when it is missing.
 */
export async function toolbarHeight(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`document.querySelector(${JSON.stringify(driver.selector('addressToolbar'))})?.getBoundingClientRect().height ?? -1`);
}

/**
 * @param label What the rectangle is, for the message.
 * @param before The rectangle before.
 * @param after The rectangle after.
 * @returns What moved, one line, empty when all edges are equal within the tolerance.
 */
export function rectProblems(label: string, before: Rect, after: Rect): string[] {
  const edges: Array<keyof Rect> = ['left', 'top', 'right', 'bottom'];
  return edges.some((edge) => Math.abs(before[edge] - after[edge]) > TOLERANCE)
    ? [`the ${label} moved from ${JSON.stringify(before)} to ${JSON.stringify(after)}`]
    : [];
}

/**
 * Waits until the address panel is gone; never throws, for cleanup.
 *
 * @param driver The lab driver.
 */
export async function closePanel(driver: Driver): Promise<void> {
  await driver.press('Escape').catch(() => undefined);
  await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(PANEL)})`, GONE_WAIT_MS).catch(() => undefined);
  await pause(ANIMATION_MS);
}

/**
 * Waits until the address panel is gone.
 *
 * @param driver The lab driver.
 * @throws {Error} When the panel stays open.
 */
export async function waitPanelGone(driver: Driver): Promise<void> {
  try {
    await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(PANEL)})`, GONE_WAIT_MS);
  } catch {
    throw new Error('the address edit panel did not close');
  }
  await pause(ANIMATION_MS);
}

/**
 * @param driver The lab driver.
 * @returns Whether the focus is on the visible page webview.
 */
export async function pageHasFocus(driver: Driver): Promise<boolean> {
  return driver.evaluate<boolean>(`(() => {
    const page = [...document.querySelectorAll(${JSON.stringify(driver.selector('tabWebview'))})].find((view) => view.getBoundingClientRect().width > 0);
    return page !== undefined && document.activeElement === page;
  })()`);
}

function highlightExpression(driver: Driver): string {
  return `(() => {
    const input = document.querySelector(${JSON.stringify(TAB_BAR_INPUT)});
    const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
    const list = document.querySelector(${JSON.stringify(driver.selector('omniDropdown'))});
    const owner = list?.querySelector('[aria-activedescendant]') ?? (list?.hasAttribute('aria-activedescendant') ? list : null);
    return (owner && owner.getAttribute('aria-activedescendant')) || (input && input.getAttribute('aria-activedescendant')) || (field && field.getAttribute('aria-activedescendant')) || null;
  })()`;
}

/**
 * @param driver The lab driver.
 * @returns The `aria-activedescendant` of the suggestion list, of the address input, or of the field, or null.
 */
export async function highlight(driver: Driver): Promise<string | null> {
  return driver.evaluate<string | null>(highlightExpression(driver));
}

/**
 * Waits until Vivaldi's suggestion list highlights an item.
 *
 * @param driver The lab driver.
 * @throws {Error} When no item is highlighted.
 */
export async function waitForHighlight(driver: Driver): Promise<void> {
  try {
    await driver.waitFor(highlightExpression(driver), OPEN_WAIT_MS);
  } catch {
    throw new Error("Vivaldi's suggestion list highlighted no item");
  }
}

/**
 * Waits until Vivaldi's suggestion list is open.
 *
 * @param driver The lab driver.
 * @throws {Error} When the list does not appear.
 */
export async function waitForDropdown(driver: Driver): Promise<void> {
  try {
    await driver.waitForElement(driver.selector('omniDropdown'));
  } catch {
    throw new Error("Vivaldi's suggestion list did not open");
  }
}
