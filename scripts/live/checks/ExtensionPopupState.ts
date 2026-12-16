import { withAddressInTabBar } from '../../../tests/live/scenarios/addressActions.js';
import { afterOpen, closeWindow, openWindow } from '../../../tests/live/scenarios/popupWindows.js';
import { installedFixture, withPinnedFixture } from '../../../tests/live/scenarios/siteControls.js';
import type { Driver } from '../Driver.js';
import { heldOpen } from './HeldState.js';
import type { SelectorState } from './SelectorStates.js';

const NO_EXTENSION = 'needs the fixture extension (--extension tests/live/fixtures/extension)';

async function withExtensionPopup(driver: Driver, inside: () => Promise<void>): Promise<void> {
  await withAddressInTabBar(driver, () =>
    withPinnedFixture(driver, async () => {
      try {
        await openWindow(driver, 'extension');
        await afterOpen(driver);
        await inside();
      } finally {
        await closeWindow(driver, 'extension');
      }
    }),
  );
}

/**
 * The extension popup of the fixture extension, opened from its shortcut in the address field of the tab bar.
 */
export const extensionPopupState: SelectorState = {
  unavailable: async (driver) => ((await installedFixture(driver)) === null ? NO_EXTENSION : null),
  ...heldOpen(withExtensionPopup),
};
