import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { bootedWindow, interfaceGap, noteTabsAndClean, pinMarkTab, WindowSampler } from './restartVariants.js';

const LABEL = 'variant iii';
const BEFORE_MS = 20_000;
const AFTER_MS = 60_000;
const SAMPLES_AFTER_BOOT = 3;

/**
 * Variant (iii), diagnostic only: restart without the payload, wait 20 s, then register the bootstrap and reload.
 */
const scenario: Scenario = {
  name: 'diagnostic 112 (iii): a reload 20 s after a restart boots the payload',
  spec: '112',
  run: async (first, lab) => {
    let driver = first;
    try {
      await pinMarkTab(first);
      driver = await lab.restart({ inject: false });
      const sampler = new WindowSampler(driver, LABEL);
      sampler.event('attached to the restarted Vivaldi, no payload, no reload');
      await sampler.sampleFor(BEFORE_MS);
      const before = interfaceGap(sampler.samples, sampler.zero);
      const reloadAt = sampler.samples.length;
      sampler.event(await lab.reload());
      await sampler.sampleFor(AFTER_MS, bootedWindow, SAMPLES_AFTER_BOOT);
      sampler.flush();
      const last = sampler.samples.at(-1);
      if (before !== null) {
        throw new Error(`${LABEL}: the window was already broken before the reload: ${before}`);
      }
      if (sampler.samples.length === reloadAt || last === undefined || !bootedWindow(last)) {
        throw new Error(`${LABEL}: after the late reload the window did not end with #browser and the payload; last sample ${last?.state ?? 'none'}`);
      }
    } finally {
      await noteTabsAndClean(driver, LABEL);
    }
  },
};

export default scenario;
