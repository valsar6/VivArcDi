import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, inPlacement, PLACEMENTS, popupPlace, popupsIn, scrollColumn, settle, withLongList } from './addressPopups.js';
import { TOLERANCE } from './column.js';

const OFFSET = 30;
const STEP = 5;

const scenario: Scenario = {
  name: 'popup follows its button while the list scrolls',
  spec: '080',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          for (const [name, open] of popupsIn(placement)) {
            await inPlacement(driver, placement, async () => {
              await scrollColumn(driver, OFFSET);
              try {
                await open(driver);
                await settle(driver);
                const before = await popupPlace(driver);
                const top = await scrollColumn(driver, OFFSET + STEP);
                await settle(driver);
                const after = await popupPlace(driver);
                const wrapperMoved = after.wrapper.top - before.wrapper.top;
                const popupMoved = after.popup.top - before.popup.top;
                const sideways = after.popup.left - before.popup.left - (after.wrapper.left - before.wrapper.left);
                if (Math.abs(wrapperMoved + STEP) > TOLERANCE) {
                  throw new Error(`the ${name} wrapper moved by ${wrapperMoved} px, expected -${STEP}`);
                }
                if (Math.abs(popupMoved - wrapperMoved) > TOLERANCE || Math.abs(sideways) > TOLERANCE) {
                  throw new Error(`the ${name} popup moved by ${popupMoved} px and ${sideways} px sideways against its wrapper, which moved by ${wrapperMoved} px`);
                }
                if (Math.abs(top - (OFFSET + STEP)) > TOLERANCE) {
                  throw new Error(`the tab list reads scrollTop ${top}, not ${OFFSET + STEP}`);
                }
              } finally {
                await closePopup(driver);
              }
            });
          }
        }
      });
    });
  },
};

export default scenario;
