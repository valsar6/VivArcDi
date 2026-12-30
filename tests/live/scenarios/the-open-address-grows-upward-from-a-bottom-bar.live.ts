import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, gridHits, openPanelByFocus } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { ADDRESS_INPUT, ROW_TOLERANCE, failOn, typeForSuggestions, visitPages } from './openAddress.js';
import { atPosition, insideProblems, windowSize } from './popupWindows.js';

const NEAR = 4;
const BORDERS = 2;

async function placeProblems(driver: Driver, pill: Rect): Promise<string[]> {
  const panel = await rectOf(driver, PANEL);
  const input = await rectOf(driver, ADDRESS_INPUT);
  const problems = insideProblems(panel, await windowSize(driver));
  if (Math.abs(panel.bottom - pill.bottom) > NEAR) {
    problems.push(`its bottom is at ${panel.bottom.toFixed(1)}, the pill's was at ${pill.bottom.toFixed(1)}`);
  }
  const free = panel.right - panel.left - (input.right - input.left);
  if (free > BORDERS + NEAR) {
    problems.push(`the address row is ${free.toFixed(1)} px narrower than the panel`);
  }
  return problems;
}

async function withList(driver: Driver, pill: Rect): Promise<string[]> {
  const list = await typeForSuggestions(driver);
  const input = await rectOf(driver, ADDRESS_INPUT);
  const problems = await placeProblems(driver, pill);
  if (list.bottom > input.top + ROW_TOLERANCE) {
    problems.push(`the list ends at ${list.bottom.toFixed(1)}, under the top of the address row ${input.top.toFixed(1)}`);
  }
  const { hits, total } = await gridHits(driver, PANEL);
  if (total === 0 || hits !== total) {
    problems.push(`only ${hits} of ${total} points of it are visible`);
  }
  return problems;
}

const scenario: Scenario = {
  name: 'the open address grows upward from a bottom bar',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await visitPages(driver);
      await atPosition(driver, 'bottom', async () => {
        try {
          const pill = await openPanelByFocus(driver);
          failOn(await placeProblems(driver, pill), 'the open address');
          failOn(await withList(driver, pill), 'the open address with the list');
        } finally {
          await closePanel(driver);
        }
      });
    });
  },
};

export default scenario;
