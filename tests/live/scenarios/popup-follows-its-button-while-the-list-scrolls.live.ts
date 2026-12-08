import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, PLACEMENTS, rectOf, scrollColumn, settle, withLongList } from './addressPopups.js';
import { TOLERANCE } from './column.js';
import { afterOpen, anchorCss, closeWindow, KINDS, openWindow, popupCss } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const OFFSET = 30;
const STEP = 5;

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup follows its button while the list scrolls',
  spec: '081',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await withPinnedFixture(driver, async () => {
          for (const placement of PLACEMENTS) {
            for (const kind of KINDS) {
              await inPlacement(driver, placement, async () => {
                await scrollColumn(driver, OFFSET);
                try {
                  await openWindow(driver, kind);
                  await afterOpen(driver);
                  const popup = popupCss(driver, kind);
                  const anchor = anchorCss(kind);
                  const popupBefore = await rectOf(driver, popup);
                  const anchorBefore = await rectOf(driver, anchor);
                  const top = await scrollColumn(driver, OFFSET + STEP);
                  await settle(driver);
                  const popupAfter = await rectOf(driver, popup);
                  const anchorAfter = await rectOf(driver, anchor);
                  const anchorMoved = anchorAfter.top - anchorBefore.top;
                  const popupMoved = popupAfter.top - popupBefore.top;
                  const sideways = popupAfter.left - popupBefore.left - (anchorAfter.left - anchorBefore.left);
                  if (Math.abs(anchorMoved + STEP) > TOLERANCE) {
                    throw new Error(`the ${kind} button moved by ${anchorMoved} px, expected -${STEP}`);
                  }
                  if (Math.abs(popupMoved - anchorMoved) > TOLERANCE || Math.abs(sideways) > TOLERANCE) {
                    throw new Error(`the ${kind} popup moved by ${popupMoved} px and ${sideways} px sideways against its button, which moved by ${anchorMoved} px`);
                  }
                  if (Math.abs(top - (OFFSET + STEP)) > TOLERANCE) {
                    throw new Error(`the tab list reads scrollTop ${top}, not ${OFFSET + STEP}`);
                  }
                } finally {
                  await closeWindow(driver, kind);
                }
              });
            }
          }
        });
      });
    });
  },
};

export default scenario;
