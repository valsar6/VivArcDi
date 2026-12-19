import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { interfaceGap, noteTabsAndClean, pinMarkTab, WindowSampler } from './restartVariants.js';

const LABEL = 'variant i';
const OBSERVE_MS = 60_000;

/**
 * Variant (i), diagnostic only: restart with no registration and no reload, then watch the restored window for 60 s.
 */
const scenario: Scenario = {
  name: 'diagnostic 112 (i): a restart without the payload keeps the restored window',
  spec: '112',
  run: async (first, lab) => {
    let driver = first;
    try {
      await pinMarkTab(first);
      driver = await lab.restart({ inject: false });
      const sampler = new WindowSampler(driver, LABEL);
      sampler.event('attached to the restarted Vivaldi, no payload, no reload');
      await sampler.sampleFor(OBSERVE_MS);
      sampler.flush();
      const gap = interfaceGap(sampler.samples, sampler.zero);
      if (gap !== null) {
        throw new Error(`${LABEL}: ${gap}`);
      }
    } finally {
      await noteTabsAndClean(driver, LABEL);
    }
  },
};

export default scenario;
