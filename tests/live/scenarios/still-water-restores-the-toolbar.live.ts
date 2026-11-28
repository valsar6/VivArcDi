import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars, WAVE_ATTRIBUTE, WAVES_KEY } from './toolbar.js';

const CHOOSE = (wave: string): string => `(async () => {
  const service = globalThis[Symbol.for(${JSON.stringify(WAVES_KEY)})];
  if (!service) throw new Error('the toolbar waves service is not published');
  await service.choose(${JSON.stringify(wave)}, { confirmed: true });
  return true;
})()`;

const scenario: Scenario = {
  name: 'still water restores the toolbar',
  spec: '074',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      await driver.evaluate(CHOOSE('breaking-wave'));
      await driver.evaluate(CHOOSE('still-water'));
      await toolbars.waitFor(original);
      const read = await toolbars.read();
      if (JSON.stringify(read) !== JSON.stringify(original)) {
        throw new Error(`still water left ${JSON.stringify(read)}, the lists were ${JSON.stringify(original)}`);
      }
      const marker = await driver.evaluate<string | null>(`document.body.getAttribute(${JSON.stringify(WAVE_ATTRIBUTE)})`);
      if (marker !== 'still-water') {
        throw new Error(`the body marker is ${JSON.stringify(marker)}, not "still-water"`);
      }
    } finally {
      await driver.evaluate(`document.body.removeAttribute(${JSON.stringify(WAVE_ATTRIBUTE)})`);
      await toolbars.write(original);
    }
  },
};

export default scenario;
