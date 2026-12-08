import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { expectClosed } from './closeOutcome.js';
import type { CloseOutcome } from './closeOutcome.js';
import { settledStripReading, stripDiffers, stripReading } from './stripReading.js';
import { hoverNarrowBar, inPlacement, movedRects, PLACEMENTS, scrollColumn, scrollDiffers, scrollState, settle, sidebarRects, withLongList } from './addressPopups.js';
import { TOLERANCE } from './column.js';
import { afterOpen, closeWindow, KINDS, openWindow } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const OFFSET = 30;

interface Widths {
  app: number;
  webview: number;
}

async function pageWidths(driver: Driver): Promise<Widths> {
  return driver.evaluate<Widths>(`(() => {
    const app = document.querySelector('#app');
    const views = [...document.querySelectorAll(${JSON.stringify(driver.selector('tabWebview'))})];
    const view = views.find((candidate) => candidate.getBoundingClientRect().width > 0);
    return { app: app ? app.getBoundingClientRect().width : -1, webview: view ? view.getBoundingClientRect().width : -1 };
  })()`);
}

function widthsDiffer(before: Widths, after: Widths): string[] {
  return (Object.keys(before) as Array<keyof Widths>).flatMap((name) =>
    Math.abs(before[name] - after[name]) > TOLERANCE ? [`the ${name} width went from ${before[name]} to ${after[name]}`] : [],
  );
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup window keeps the sidebar still',
  spec: '081',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await withPinnedFixture(driver, async () => {
          for (const placement of PLACEMENTS) {
            for (const kind of KINDS) {
              await inPlacement(driver, placement, async () => {
                await scrollColumn(driver, OFFSET);
                await hoverNarrowBar(driver);
                await settle(driver);
                const reference = await settledStripReading(driver);
                const before = await sidebarRects(driver);
                const scrollBefore = await scrollState(driver);
                const widthsBefore = await pageWidths(driver);
                let closed: CloseOutcome;
                try {
                  await openWindow(driver, kind);
                  await afterOpen(driver);
                  await settle(driver);
                  const problems = [...movedRects(before, await sidebarRects(driver)), ...scrollDiffers(scrollBefore, await scrollState(driver)), ...widthsDiffer(widthsBefore, await pageWidths(driver)), ...stripDiffers(reference, await stripReading(driver))];
                  if (problems.length > 0) {
                    throw new Error(`with the ${kind} window open: ${problems.join('; ')}`);
                  }
                } finally {
                  closed = await closeWindow(driver, kind);
                }
                expectClosed(closed, `${kind} window`);
              });
            }
          }
        });
      });
    });
  },
};

export default scenario;
