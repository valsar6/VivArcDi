import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GestureLog } from './gestureLog.js';
import { applyWaveFromCaret, expectIcon, expectSettingsButton, withPanelBarShown } from './settingsButton.js';
import { Toolbars } from './toolbar.js';

const START_WAVE = 'still-water';
const APPLIED_WAVE = 'swell';

const scenario: Scenario = {
  name: 'the caret applies a wave from the panel bar',
  spec: '085',
  run: (driver) =>
    withPanelBarShown(driver, async () => {
      const toolbars = new Toolbars(driver);
      await toolbars.ready();
      const original = await toolbars.read();
      try {
        await expectSettingsButton(driver);
        await toolbars.choose(START_WAVE);
        await expectIcon(driver, START_WAVE);
        const log = new GestureLog(driver);
        await log.explain(() => applyWaveFromCaret(driver, APPLIED_WAVE, log));
      } finally {
        await toolbars.restore(original);
      }
    }),
};

export default scenario;
