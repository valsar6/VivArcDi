import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel } from './addressEdit.js';
import { inPlacement, PLACEMENTS } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { BREAKING_WAVE, Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { TOLERANCE } from './column.js';

const NAVIGATION_LISTS: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'Back', 'Forward', 'Reload', 'AddressField', 'Spacer'],
  after: ['NewTab'],
};
const COMPACT_NAVIGATION_LISTS: ToolbarLists = {
  before: ['Spacer', 'Back', 'Forward', 'Reload', 'AddressField'],
  after: BREAKING_WAVE.after,
};
const NAVIGATION_ROW_WAIT_MS = 5000;
const BORDER_WIDTH = 1;
const BORDER_TOLERANCE = 0.1;
const SIDES = ['top', 'right', 'bottom', 'left'];

interface Geometry {
  borders: number[];
  panel: Rect;
  navigation: Rect | null;
}

const READ_SOURCE = (driver: Driver): string => `(() => {
  const panel = document.querySelector(${JSON.stringify(PANEL)});
  if (!panel) return null;
  const style = getComputedStyle(panel);
  const box = panel.getBoundingClientRect();
  const names = ['Back', 'Forward', 'Reload'];
  const row = [...document.querySelectorAll(${JSON.stringify(driver.selector('nestedButtons'))})].find((candidate) =>
    names.every((name) => candidate.querySelector('[data-name="' + name + '"]') !== null));
  const read = (rect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
  return {
    borders: ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(style['border' + side + 'Width'])),
    panel: read(box),
    navigation: row ? read(row.getBoundingClientRect()) : null,
  };
})()`;

const NAVIGATION_ROW_SOURCE = (driver: Driver): string => `([...document.querySelectorAll(${JSON.stringify(driver.selector('nestedButtons'))})].some((row) =>
  ['Back', 'Forward', 'Reload'].every((name) => row.querySelector('[data-name="' + name + '"]') !== null)))`;

async function waitForNavigationRow(driver: Driver, placement: string): Promise<void> {
  try {
    await driver.waitFor(NAVIGATION_ROW_SOURCE(driver), NAVIGATION_ROW_WAIT_MS);
  } catch (error) {
    throw new Error(`[${placement}] the Back, Forward and Reload row is not drawn above the address field`, { cause: error });
  }
}

function borderProblems(borders: number[]): string[] {
  return borders.flatMap((width, index) =>
    Math.abs(width - BORDER_WIDTH) > BORDER_TOLERANCE
      ? [`the ${SIDES[index] ?? 'unknown'} border of the address panel is ${width}px, not ${BORDER_WIDTH}px`]
      : [],
  );
}

function overlaps(first: Rect, second: Rect): boolean {
  const width = Math.min(first.right, second.right) - Math.max(first.left, second.left);
  const height = Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top);
  return width > TOLERANCE && height > TOLERANCE;
}

async function panelProblems(driver: Driver): Promise<string[]> {
  const geometry = await driver.evaluate<Geometry | null>(READ_SOURCE(driver));
  if (geometry === null) {
    return ['the address panel is not open'];
  }
  const problems = borderProblems(geometry.borders);
  if (geometry.navigation === null) {
    problems.push('the Back, Forward and Reload row is missing');
  } else if (overlaps(geometry.panel, geometry.navigation)) {
    problems.push(`the open address ${JSON.stringify(geometry.panel)} overlaps the navigation row ${JSON.stringify(geometry.navigation)}`);
  }
  return problems;
}

async function checkPanel(driver: Driver, placement: string): Promise<void> {
  await openPanel(driver);
  try {
    const problems = await panelProblems(driver);
    if (problems.length > 0) {
      throw new Error(`[${placement}] ${problems.join('; ')}`);
    }
  } finally {
    await closePanel(driver);
  }
}

const scenario: Scenario = {
  name: 'the open address keeps clear of the navigation row',
  spec: '119',
  run: async (driver) => {
    await withAddressInTabBar(driver, async (toolbars) => {
      await toolbars.write(NAVIGATION_LISTS);
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          if (placement === 'compact') {
            await new Toolbars(driver).write(COMPACT_NAVIGATION_LISTS);
          }
          await waitForNavigationRow(driver, placement);
          await checkPanel(driver, placement);
        });
      }
    });
  },
};

export default scenario;
