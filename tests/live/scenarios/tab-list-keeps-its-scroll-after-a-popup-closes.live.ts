import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, inPlacement, PLACEMENTS, scrollColumn, scrollDiffers, scrollState, settle, withLongList } from './addressPopups.js';
import { popupsIn } from './siteInfo.js';

const OFFSET = 30;
const AFTER_CLOSE_MS = 300;

const scenario: Scenario = {
  name: 'tab list keeps its scroll after a popup closes',
  spec: '080',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          for (const [name, open] of popupsIn(placement)) {
            await inPlacement(driver, placement, async () => {
              await scrollColumn(driver, OFFSET);
              const before = await scrollState(driver);
              const problems: string[] = [];
              try {
                await open(driver);
                await settle(driver);
                problems.push(...scrollDiffers(before, await scrollState(driver)).map((line) => `while the ${name} popup was open ${line}`));
              } finally {
                await closePopup(driver);
              }
              await settle(driver);
              await new Promise((resolve) => setTimeout(resolve, AFTER_CLOSE_MS));
              const after = await scrollState(driver);
              problems.push(...scrollDiffers(before, after).map((line) => `after the ${name} popup closed ${line}`));
              if (problems.length > 0) {
                throw new Error(problems.join('; '));
              }
            });
          }
        }
      });
    });
  },
};

export default scenario;
