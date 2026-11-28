import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { AFTER, BEFORE, Toolbars } from './toolbar.js';

const WRITTEN = { before: [] as string[], after: ['TabsTrash', 'TabButton'] };

const scenario: Scenario = {
  name: 'a written toolbar list shows without a reload',
  spec: '074',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    await driver.evaluate(`(() => {
      window.__waveReload = true;
      window.__waveEvents = [];
      window.__waveListener = (path) => window.__waveEvents.push(path);
      vivaldi.prefs.onChanged.addListener(window.__waveListener);
    })()`);
    try {
      await toolbars.write(WRITTEN);
      const kept = await driver.evaluate<boolean>('window.__waveReload === true');
      const events = await driver.evaluate<string[]>('window.__waveEvents.slice()');
      const read = await toolbars.read();
      if (!kept) {
        throw new Error('the window was reloaded');
      }
      for (const path of [BEFORE, AFTER]) {
        const count = events.filter((event) => event === path).length;
        if (count !== 1) {
          throw new Error(`onChanged fired ${count} times for ${path}`);
        }
      }
      if (JSON.stringify(read) !== JSON.stringify(WRITTEN)) {
        throw new Error(`read back ${JSON.stringify(read)}, wrote ${JSON.stringify(WRITTEN)}`);
      }
    } finally {
      await driver.evaluate(`(() => { vivaldi.prefs.onChanged.removeListener(window.__waveListener); delete window.__waveEvents; delete window.__waveListener; delete window.__waveReload; })()`);
      await toolbars.write(original);
    }
  },
};

export default scenario;
