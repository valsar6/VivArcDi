import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { confirmWaveFromCaret, withPanelBarShown } from './settingsButton.js';
import { Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

const START_WAVE = 'still-water';
const APPLIED_WAVE = 'swell';
const NO_WAVE_LISTS: ToolbarLists = { before: ['WorkspaceButton', 'FlexibleSpacer', 'TabButton'], after: ['NewTab'] };

const scenario: Scenario = {
  name: 'the wave popover keeps its confirmation inside the window',
  spec: '085',
  run: (driver) =>
    withPanelBarShown(driver, async () => {
      const toolbars = new Toolbars(driver);
      await toolbars.ready();
      const original = await toolbars.read();
      try {
        await toolbars.choose(START_WAVE);
        await toolbars.write(NO_WAVE_LISTS);
        await confirmWaveFromCaret(driver, APPLIED_WAVE);
      } finally {
        await toolbars.restore(original);
      }
    }),
};

export default scenario;
