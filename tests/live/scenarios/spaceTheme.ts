import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { ACTIVE_WORKSPACE, HEADER, selectWorkspace } from './narrowBar.js';
import { openTileMenu } from './tile.js';

export const PANEL = '[data-vivarcdi-theme-panel]';
export const FIELD = '[data-vivarcdi-theme-field]';
export const HANDLE = '[data-vivarcdi-theme-handle]';

const ITEM = '[data-vivarcdi-menu] [role="menuitem"]';
const LABEL = 'Edit Theme Color…';
const RESET = '.vivarcdi-theme-reset';
const NEXT = '.vivarcdi-theme-next';
const ENDS = '[data-vivarcdi-fixed-top], [data-vivarcdi-fixed-bottom]';

/** What the window paints: the background of the window and of the fixed ends of the tab bar, and its flat colors. */
export interface WindowColors {
  palette: string | null;
  space: string;
  ink: string;
  window: string;
  ends: string[];
}

/**
 * @param driver The lab driver.
 * @returns The colors on screen.
 */
export function windowColors(driver: Driver): Promise<WindowColors> {
  return driver.evaluate<WindowColors>(`(() => {
    const browser = document.querySelector('#browser');
    const image = (element) => getComputedStyle(element).backgroundImage;
    return {
      palette: browser.getAttribute('data-vivarcdi-palette'),
      space: browser.style.getPropertyValue('--vivarcdi-space'),
      ink: browser.style.getPropertyValue('--vivarcdi-ink'),
      window: image(browser),
      ends: [...document.querySelectorAll(${quoteForJavaScriptSource(ENDS)})].map(image),
    };
  })()`);
}

/**
 * Opens the color panel of the shown workspace from the menu of its header.
 *
 * @param driver The lab driver.
 */
export async function openThemePanel(driver: Driver): Promise<void> {
  await openTileMenu(driver, { row: HEADER });
  await driver.click(ITEM, LABEL);
  await driver.waitForElement(PANEL);
  await driver.evaluate(`focusMark('panel open')`);
}

/**
 * Closes the color panel with Escape.
 *
 * @param driver The lab driver.
 */
export async function closeThemePanel(driver: Driver): Promise<void> {
  await driver.evaluate(`focusMark('before escape')`);
  await driver.press('Escape');
  const read = (): Promise<string> => driver.evaluate<string>('focusLog.join(" | ")');
  try {
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(PANEL)}) === null`);
  } catch (error) {
    throw new Error(`FOCUS ${await read()}`, { cause: error });
  }
  driver.note(`FOCUS ${await read()}`);
}

/**
 * Gives the shown workspace one of the one-color presets of the second page.
 *
 * @param driver The lab driver.
 * @param preset The name of the preset.
 */
export async function choosePreset(driver: Driver, preset: string): Promise<void> {
  const swatch = `[data-vivarcdi-theme-preset="${preset}"]`;
  await openThemePanel(driver);
  if (!(await driver.exists(swatch))) {
    await driver.click(NEXT);
  }
  await driver.click(swatch);
  await driver.waitFor(`document.querySelector('${swatch}')?.getAttribute('aria-pressed') === 'true'`);
  await closeThemePanel(driver);
}

async function resetColor(driver: Driver, workspace: string | null): Promise<void> {
  if (await driver.exists(PANEL)) {
    await closeThemePanel(driver);
  }
  if ((await driver.evaluate<string | null>(ACTIVE_WORKSPACE)) !== workspace) {
    await selectWorkspace(driver, workspace);
  }
  await openThemePanel(driver);
  if (await driver.evaluate<boolean>(`!document.querySelector('${RESET}').disabled`)) {
    await driver.click(RESET);
  }
  await closeThemePanel(driver);
}

/**
 * Runs a check that colors workspaces, then takes their colors away and shows the first workspace again.
 *
 * @param driver The lab driver.
 * @param workspaces The workspaces the check colors, by name; null is the tabs outside every workspace.
 * @param check What to run.
 */
export async function withSpaceColors(driver: Driver, workspaces: Array<string | null>, check: () => Promise<void>): Promise<void> {
  const previous = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
  try {
    await check();
  } finally {
    try {
      for (const workspace of workspaces) {
        await resetColor(driver, workspace);
      }
      if ((await driver.evaluate<string | null>(ACTIVE_WORKSPACE)) !== previous) {
        await selectWorkspace(driver, previous);
      }
    } catch (error) {
      driver.note(`could not put the colors back: ${String(error)}`);
    }
  }
}
