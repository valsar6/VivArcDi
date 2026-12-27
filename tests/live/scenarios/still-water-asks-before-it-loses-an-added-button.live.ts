import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { acceptWave, askWaveFromCaret, withPanelBarShown } from './settingsButton.js';
import { RIPPLE, Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

const STILL_WATER = 'still-water';
const LOSS_TEXT = 'Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.';
const ADDED: ToolbarLists = { before: RIPPLE.before, after: ['Reload'] };

const scenario: Scenario = {
  name: 'still water asks before it loses an added button',
  spec: '074',
  run: (driver) =>
    withPanelBarShown(driver, async () => {
      const toolbars = new Toolbars(driver);
      await toolbars.ready();
      const original = await toolbars.read();
      const expectLists = async (when: string, lists: ToolbarLists): Promise<void> => {
        const read = await toolbars.read();
        if (JSON.stringify(read) !== JSON.stringify(lists)) {
          throw new Error(`${when} the lists are ${JSON.stringify(read)}, expected ${JSON.stringify(lists)}`);
        }
      };
      try {
        await toolbars.choose('ripple');
        await toolbars.write(ADDED);
        const said = await askWaveFromCaret(driver, STILL_WATER);
        if (!said.includes(LOSS_TEXT)) {
          throw new Error(`the popover says ${JSON.stringify(said)}`);
        }
        await expectLists('before the confirmation', ADDED);
        await acceptWave(driver, STILL_WATER);
        await toolbars.waitFor(original);
        await expectLists('after the confirmation', original);
      } finally {
        await toolbars.restore(original);
      }
    }),
};

export default scenario;
