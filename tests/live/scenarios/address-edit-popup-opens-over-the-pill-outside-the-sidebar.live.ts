import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePanel, gridHits, openPanel, PANEL, panelPlace } from './addressEdit.js';
import { hiddenReason } from './addressPopups.js';
import { insideProblems, windowSize } from './popupWindows.js';

const NEAR = 4;

async function problemsAt(driver: Driver): Promise<string[]> {
  const pill = await openPanel(driver);
  const place = await panelPlace(driver, pill);
  const hidden = await hiddenReason(driver, PANEL);
  if (hidden !== null) {
    return [hidden];
  }
  const position = await driver.evaluate<string>(`getComputedStyle(document.querySelector(${JSON.stringify(PANEL)})).position`);
  const grid = await gridHits(driver, PANEL);
  const size = await windowSize(driver);
  const problems = [...insideProblems(place.panel, size)];
  if (position !== 'fixed') {
    problems.push(`the panel has position ${JSON.stringify(position)}, not fixed`);
  }
  if (grid.total === 0 || grid.hits !== grid.total) {
    problems.push(`only ${grid.hits} of ${grid.total} points of the panel hit the panel`);
  }
  if (Math.abs(place.panel.left - place.pill.left) > NEAR || Math.abs(place.panel.top - place.pill.top) > NEAR) {
    problems.push(`the panel top-left ${place.panel.left},${place.panel.top} is not within ${NEAR} px of the pill ${place.pill.left},${place.pill.top}`);
  }
  return problems;
}

const scenario: Scenario = {
  name: 'address edit popup opens over the pill outside the sidebar',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      try {
        const problems = await problemsAt(driver);
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      } finally {
        await closePanel(driver);
      }
    });
  },
};

export default scenario;
