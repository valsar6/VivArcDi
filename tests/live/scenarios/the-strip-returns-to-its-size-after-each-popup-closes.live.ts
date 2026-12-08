import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, inPlacement, openBookmark, scrollColumn, settle, withLongList } from './addressPopups.js';
import { expectClosed } from './closeOutcome.js';
import type { CloseOutcome } from './closeOutcome.js';
import { productDefect } from './productDefect.js';
import { afterOpen, closeWindow, openWindow } from './popupWindows.js';
import { settledStripReading, stripDiffers, stripReading } from './stripReading.js';
import type { StripReading } from './stripReading.js';
import { withPinnedFixture } from './siteControls.js';

const OFFSET = 30;
const ROUNDS = 3;

interface Popup {
  name: string;
  open: (driver: Driver) => Promise<void>;
  close: (driver: Driver) => Promise<CloseOutcome>;
}

const POPUPS: Popup[] = [
  { name: 'extension window', open: (driver) => openWindow(driver, 'extension'), close: (driver) => closeWindow(driver, 'extension') },
  { name: 'site window', open: (driver) => openWindow(driver, 'site'), close: (driver) => closeWindow(driver, 'site') },
  { name: 'bookmark popup', open: openBookmark, close: closePopup },
];

async function openAndClose(driver: Driver, popup: Popup): Promise<void> {
  let closed: CloseOutcome;
  try {
    await popup.open(driver);
    await afterOpen(driver);
  } finally {
    closed = await popup.close(driver);
  }
  expectClosed(closed, popup.name);
}

async function round(driver: Driver, number: number, reference: StripReading): Promise<void> {
  for (const popup of POPUPS) {
    await openAndClose(driver, popup);
    await settle(driver);
    const lines = stripDiffers(reference, await stripReading(driver));
    if (lines.length > 0) {
      throw productDefect(`after round ${number} of ${ROUNDS} of the ${popup.name}`, lines.join('; '));
    }
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 092`.
 */
const scenario: Scenario = {
  name: 'the strip returns to its size after each popup closes',
  spec: '092',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await withPinnedFixture(driver, async () => {
          await inPlacement(driver, 'left', async () => {
            await scrollColumn(driver, OFFSET);
            await settle(driver);
            const reference = await settledStripReading(driver);
            for (let number = 1; number <= ROUNDS; number++) {
              await round(driver, number, reference);
            }
          });
        });
      });
    });
  },
};

export default scenario;
