import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';

const scenario: Scenario = {
  name: 'a silent tab loses the page scripts',
  spec: '742',
  run: async (driver) => {
    throw new Error(`PROBE ${await driver.evaluate<string>('String(window.stockReload)')}`);
  },
};

export default scenario;
