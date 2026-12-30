import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { activeTabVoice, MOVES_SOURCE } from '../../../scripts/live/scenarios/SilentTab.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { CLOSINGS, expectGoneWithin } from './popupGone.js';
import type { Target } from './popupGone.js';
import { popupsIn } from './siteInfo.js';

const BARS: Placement[] = ['left', 'right', 'compact', 'top', 'bottom'];

function targetOf(driver: Driver, name: string): Target {
  return { what: name, popupCss: driver.selector(name === 'site info' ? 'siteInfoPopup' : 'bookmarkPopup') };
}

const scenario: Scenario = {
  name: 'a native popup closed by Escape or outside click is gone within a second',
  spec: '080',
  run: async (driver) => {
    const lines = [`STOCK ${await driver.evaluate<string>('String(window.stockMoves)')}`, `PAYLOAD ${await driver.evaluate<string>(MOVES_SOURCE)}`];
    const say = async (mark: string): Promise<void> => void lines.push(`${mark}: ${await activeTabVoice(driver)}`);
    await say('before the address');
    await withAddressInTabBar(driver, async () => {
      await say('address in the tab bar');
      for (const placement of BARS) {
        await inPlacement(driver, placement, async () => {
          await say(`${placement} entered`);
          for (const [name, open] of popupsIn(placement)) {
            for (const closing of CLOSINGS) {
              try {
                await open(driver);
              } catch (error) {
                throw new Error(`the ${name} popup did not open before ${closing}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
              }
              await expectGoneWithin(driver, targetOf(driver, name), closing);
              await say(`${placement} ${name} ${closing}`);
            }
          }
        }).catch((error: unknown) => void lines.push(`${placement} ERROR ${String(error)}`));
        await say(`${placement} left`);
      }
    });
    await say('after all');
    throw new Error(`PROBE ${lines.join(' ## ')}`);
  },
};

export default scenario;
