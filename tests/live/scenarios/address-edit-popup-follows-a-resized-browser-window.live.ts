import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel, typeText, waitForDropdown } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { MARGIN, insideProblems, readBounds, windowSize, writeBounds } from './popupWindows.js';

const SIZES = [
  { width: 1000, height: 700, state: 'normal' },
  { width: 760, height: 560, state: 'normal' },
  { width: 900, height: 620, state: 'normal' },
];
const BOTTOM_TOLERANCE = 2;
const SUGGESTION = 'vivaldi';

async function problemsAt(driver: Driver): Promise<string[]> {
  const size = await windowSize(driver);
  const problems = [...insideProblems(await rectOf(driver, PANEL), size)];
  const dropdown = await driver.evaluate<Rect | null>(`(() => {
    const list = document.querySelector(${JSON.stringify(`${driver.selector('omniDropdown')} .OmniDropdown-Collection`)});
    if (!list) return null;
    const { left, top, right, bottom } = list.getBoundingClientRect();
    return { left, top, right, bottom };
  })()`);
  if (!dropdown) {
    problems.push("Vivaldi's suggestion list is not open after the resize");
  } else if (dropdown.bottom > size.height - MARGIN + BOTTOM_TOLERANCE) {
    problems.push(`the list bottom ${Math.round(dropdown.bottom)} is past ${Math.round(size.height - MARGIN)}`);
  }
  return problems;
}

async function followsSizes(driver: Driver): Promise<void> {
  for (const size of SIZES) {
    await writeBounds(driver, size);
    const problems = await problemsAt(driver);
    if (problems.length > 0) {
      throw new Error(`after a resize to ${size.width}x${size.height}: ${problems.join('; ')}`);
    }
  }
}

const scenario: Scenario = {
  name: 'address edit popup follows a resized browser window',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const original = await readBounds(driver);
      try {
        await writeBounds(driver, SIZES[0] ?? original);
        await openPanel(driver);
        await typeText(driver, SUGGESTION);
        await waitForDropdown(driver);
        await followsSizes(driver);
      } finally {
        await closePanel(driver);
        await writeBounds(driver, original).catch(() => undefined);
      }
    });
  },
};

export default scenario;
