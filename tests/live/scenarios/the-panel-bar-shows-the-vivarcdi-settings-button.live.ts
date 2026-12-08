import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { chooseThroughService, expectSettingsButton, withPanelBarShown } from './settingsButton.js';
import { Toolbars } from './toolbar.js';

const RIPPLE_WAVE = 'ripple';

const scenario: Scenario = {
  name: 'the panel bar shows the VivArcDi settings button',
  spec: '085',
  run: (driver) =>
    withPanelBarShown(driver, async () => {
      const toolbars = new Toolbars(driver);
      await toolbars.ready();
      const original = await toolbars.read();
      try {
        await expectSettingsButton(driver);
        await chooseThroughService(driver, RIPPLE_WAVE);
      } finally {
        await toolbars.restore(original);
      }
    }),
};

export default scenario;
