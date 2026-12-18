import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAutoHide } from './autoHide.js';
import { columnProblems, expectNoProblems, readPlacement, SECTION, TILES, withFolderSection } from './folderPlacement.js';

const HEADER = '[data-vivarcdi-space-header]';
const STATE_WAIT_MS = 3000;
const POLL_MS = 100;

const SECTION_SHOWN = `(() => {
  const section = document.querySelector(${JSON.stringify(SECTION)});
  if (section === null) return false;
  const { width, height } = section.getBoundingClientRect();
  return width > 0 && height > 0;
})()`;

const STATE = (driver: Driver): string => `(() => {
  const box = (css) => {
    const element = document.querySelector(css);
    if (element === null) return null;
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return [left, top, right, bottom].map((value) => Math.round(value));
  };
  const section = document.querySelector(${JSON.stringify(SECTION)});
  const header = document.querySelector(${JSON.stringify(HEADER)});
  return JSON.stringify({
    section: box(${JSON.stringify(SECTION)}),
    hidden: section?.hasAttribute('hidden') ?? null,
    rows: section?.children.length ?? null,
    tiles: box(${JSON.stringify(TILES)}),
    bar: box(${JSON.stringify(driver.selector('tabBar'))}),
    workspace: header?.querySelector('.vivarcdi-space-name')?.textContent ?? null,
  });
})()`;

async function waitForSection(driver: Driver): Promise<void> {
  const deadline = Date.now() + STATE_WAIT_MS;
  while (!(await driver.evaluate<boolean>(SECTION_SHOWN)) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  if (!(await driver.evaluate<boolean>(SECTION_SHOWN))) {
    throw new Error(`with the sidebar set to auto-hide the folders section is hidden: ${await driver.evaluate<string>(STATE(driver))}`);
  }
}

const scenario: Scenario = {
  name: 'the folders section sits below the Favorites grid also when the sidebar hides itself',
  spec: '009',
  run: async (driver) => {
    await withFolderSection(driver, async () => {
      expectNoProblems(columnProblems(await readPlacement(driver)), 'with the sidebar shown');
      await withAutoHide(driver, async () => {
        const wrapper = JSON.stringify(driver.selector('autoHideWrapper'));
        const inside = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(SECTION)})?.closest(${wrapper}) !== null`);
        if (!inside) {
          throw new Error('with the sidebar set to auto-hide the folders section is not inside the auto-hide wrapper');
        }
        await waitForSection(driver);
        expectNoProblems(columnProblems(await readPlacement(driver)), 'with the sidebar set to auto-hide');
      });
    });
  },
};

export default scenario;
