import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ARCHIVE_BUTTON, ARCHIVE_PANEL, NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'the narrow bar shows the archive icon and a click opens the archive',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      const problems = await bar.archiveProblems();
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
      await driver.click(ARCHIVE_BUTTON);
      try {
        await driver.waitForElement(ARCHIVE_PANEL);
      } finally {
        await driver.press('Escape');
        await driver.waitFor(`document.querySelector(${JSON.stringify(ARCHIVE_PANEL)}) === null`).catch(() => undefined);
      }
    }),
};

export default scenario;
