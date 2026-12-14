import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';

interface Sample {
  at: number;
  origin: number;
  ready: string;
  marker: boolean;
  tabBar: boolean;
  active: boolean;
  boot: string;
}

const WATCH_MS = 8000;
const SAMPLE_MS = 200;

const READ = `(() => {
  const boot = document.getElementById('browser')?.dataset['vivarcdiVersion'] ?? 'none';
  return {
    at: Math.round(performance.now()),
    origin: Math.round(performance.timeOrigin),
    ready: document.readyState,
    marker: window.__vivarcdiBeforeReload === true,
    tabBar: document.querySelector('#tabs-tabbar-container') !== null,
    active: document.querySelector('#browser[data-vivarcdi-active]') !== null,
    boot,
  };
})()`;

async function sample(driver: Driver): Promise<Sample> {
  return driver.evaluate<Sample>(READ).catch((): Sample => ({ at: -1, origin: -1, ready: 'destroyed', marker: false, tabBar: false, active: false, boot: 'destroyed' }));
}

const scenario: Scenario = {
  name: 'probe: 574 reload check',
  spec: '080',
  run: async (driver: Driver) => {
    const before = await sample(driver);
    await driver.evaluate('window.__vivarcdiBeforeReload = true; setTimeout(() => location.reload(), 0)').catch(() => undefined);
    const samples: Sample[] = [];
    const deadline = Date.now() + WATCH_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, SAMPLE_MS));
      samples.push(await sample(driver));
    }
    const after = samples.filter((item) => item.origin !== before.origin);
    throw new Error(`PROBE574R before=${JSON.stringify(before)} after=${after.length === 0 ? 'same document' : JSON.stringify(after.slice(0, 3))} last=${JSON.stringify(samples[samples.length - 1])}`);
  },
};

export default scenario;
