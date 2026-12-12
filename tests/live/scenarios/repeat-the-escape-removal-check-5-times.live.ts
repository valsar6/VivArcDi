import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import removal from './a-native-popup-closed-by-escape-or-outside-click-is-gone-within-a-second.live.js';

const REPETITIONS = 5;

const scenario: Scenario = {
  name: 'probe: the Escape removal check five times',
  spec: '080',
  run: async (driver) => {
    const outcomes: string[] = [];
    for (let repetition = 1; repetition <= REPETITIONS; repetition += 1) {
      try {
        await removal.run(driver);
        outcomes.push(`#${repetition} pass`);
      } catch (error) {
        outcomes.push(`#${repetition} FAIL ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    throw new Error(`PROBE ${outcomes.join(' || ')}`);
  },
};

export default scenario;
