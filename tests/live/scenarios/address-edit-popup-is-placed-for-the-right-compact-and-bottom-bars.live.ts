import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { keepingBarWidth } from './compactBar.js';
import { closePanel, openPanel, openPanelByFocus, panelPlace } from './addressEdit.js';
import type { PanelPlace } from './addressEdit.js';
import { inPlacement, rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { MARGIN, atPosition, insideProblems, windowSize } from './popupWindows.js';
import type { Size } from './popupWindows.js';

const NEAR = 4;

async function openPlace(driver: Driver, open: (driver: Driver) => Promise<Rect> = openPanel): Promise<PanelPlace> {
  const pill = await open(driver);
  return panelPlace(driver, pill);
}

function aligned(place: PanelPlace, side: 'start' | 'end', size: Size): boolean {
  const clampStart = place.panel.left <= MARGIN + 1;
  const clampEnd = place.panel.right >= size.width - MARGIN - 1;
  return side === 'end'
    ? Math.abs(place.panel.right - place.pill.right) <= NEAR || clampEnd
    : Math.abs(place.panel.left - place.pill.left) <= NEAR || clampStart;
}

function overProblems(place: PanelPlace, side: 'start' | 'end', size: Size): string[] {
  const problems = [...insideProblems(place.panel, size)];
  if (!aligned(place, side, size)) {
    problems.push(`the ${side} of the panel is not on the ${side} of the pill`);
  }
  if (Math.abs(place.panel.top - place.pill.top) > NEAR) {
    problems.push(`the panel top ${place.panel.top} is not on the pill top ${place.pill.top}`);
  }
  return problems;
}

function overPillProblems(place: PanelPlace): string[] {
  const { panel, pill } = place;
  const vertical = panel.top < pill.bottom && panel.bottom > pill.top;
  const horizontal = panel.left < pill.right && panel.right > pill.left;
  return vertical && horizontal ? [] : ['the panel does not sit over the pill'];
}

async function inRight(driver: Driver): Promise<void> {
  try {
    const place = await openPlace(driver);
    const problems = overProblems(place, 'end', await windowSize(driver));
    const column = await rectOf(driver, driver.selector('tabsContainer'));
    const panelWidth = place.panel.right - place.panel.left;
    const pillWidth = place.pill.right - place.pill.left;
    if (panelWidth > pillWidth + 1 && !(place.panel.left < column.left)) {
      problems.push('the panel does not overhang the page to the left');
    }
    if (problems.length > 0) {
      throw new Error(`on the right: ${problems.join('; ')}`);
    }
  } finally {
    await closePanel(driver);
  }
}

async function inCompact(driver: Driver): Promise<void> {
  try {
    const place = await openPlace(driver);
    const problems = overProblems(place, 'start', await windowSize(driver));
    const collapsed = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(driver.selector('tabBar'))}).classList.contains('narrow')`);
    if (collapsed) {
      problems.push('the compact bar collapsed while the panel was open');
    }
    if (problems.length > 0) {
      throw new Error(`in compact: ${problems.join('; ')}`);
    }
  } finally {
    await closePanel(driver);
  }
}

async function atBottom(driver: Driver): Promise<void> {
  try {
    const place = await openPlace(driver, openPanelByFocus);
    const problems = [...insideProblems(place.panel, await windowSize(driver)), ...overPillProblems(place)];
    if (Math.abs(place.panel.bottom - place.pill.bottom) > NEAR) {
      problems.push(`the panel bottom ${place.panel.bottom} is not on the pill bottom ${place.pill.bottom}`);
    }
    if (problems.length > 0) {
      throw new Error(`at the bottom: ${problems.join('; ')}`);
    }
  } finally {
    await closePanel(driver);
  }
}

const scenario: Scenario = {
  name: 'address edit popup is placed for the right, compact and bottom bars',
  spec: '082',
  run: async (driver) => {
    await keepingBarWidth(driver, () =>
      withAddressInTabBar(driver, async () => {
        await inPlacement(driver, 'right', () => inRight(driver));
        await inPlacement(driver, 'compact', () => inCompact(driver));
        await atPosition(driver, 'bottom', () => atBottom(driver));
      }),
    );
  },
};

export default scenario;
