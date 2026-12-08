import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { expectClosed } from './closeOutcome.js';
import type { CloseOutcome } from './closeOutcome.js';
import { settledStripReading, stripDiffers, stripReading } from './stripReading.js';
import { closePopup, floatingMarks, hoverNarrowBar, inPlacement, PLACEMENTS, scrollColumn, scrollDiffers, scrollState, settle, withLongList } from './addressPopups.js';
import { popupsIn } from './siteInfo.js';

const OFFSET = 30;

const scenario: Scenario = {
  name: 'nothing is left over after a popup closes',
  spec: '080',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          for (const [name, open] of popupsIn(placement)) {
            await inPlacement(driver, placement, async () => {
              await scrollColumn(driver, OFFSET);
              await hoverNarrowBar(driver);
              await settle(driver);
              const reference = await settledStripReading(driver);
              const marksBefore = await floatingMarks(driver);
              const scrollBefore = await scrollState(driver);
              let closed: CloseOutcome;
              try {
                await open(driver);
                await settle(driver);
                const during = await floatingMarks(driver);
                if (during.attribute !== 1 || during.properties < 1) {
                  throw new Error(`the ${name} popup is open and the page has ${during.attribute} floating attributes and ${during.properties} popup properties, expected 1 and at least 1`);
                }
              } finally {
                closed = await closePopup(driver);
              }
              expectClosed(closed, `${name} popup`);
              await settle(driver);
              const after = await floatingMarks(driver);
              const problems = [...scrollDiffers(scrollBefore, await scrollState(driver)), ...stripDiffers(reference, await stripReading(driver))];
              if (after.attribute !== 0 || after.properties !== 0) {
                problems.push(`${after.attribute} floating attributes and ${after.properties} popup properties are left`);
              }
              if (after.style !== marksBefore.style) {
                problems.push(`the column style was ${JSON.stringify(marksBefore.style)} and is ${JSON.stringify(after.style)}`);
              }
              if (problems.length > 0) {
                throw new Error(`after the ${name} popup closed: ${problems.join('; ')}`);
              }
            });
          }
        }
      });
    });
  },
};

export default scenario;
