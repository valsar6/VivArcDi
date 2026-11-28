import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const scenario: Scenario = {
  name: 'still water restores the toolbar',
  spec: '074',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      await toolbars.choose('breaking-wave');
      await toolbars.choose('still-water');
      await toolbars.waitFor(original);
      const read = await toolbars.read();
      if (JSON.stringify(read) !== JSON.stringify(original)) {
        throw new Error(`still water left ${JSON.stringify(read)}, the lists were ${JSON.stringify(original)}`);
      }
      const marker = await toolbars.marker();
      if (marker !== 'still-water') {
        throw new Error(`the body marker is ${JSON.stringify(marker)}, not "still-water"`);
      }
    } finally {
      await toolbars.restore(original);
    }
  },
};

export default scenario;
