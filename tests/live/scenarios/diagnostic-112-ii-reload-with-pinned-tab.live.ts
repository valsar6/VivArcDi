import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { bootedWindow, noteTabsAndClean, pinMarkTab, WindowSampler } from './restartVariants.js';

const LABEL = 'variant ii';
const BEFORE_MS = 4000;
const AFTER_MS = 60_000;
const SAMPLES_AFTER_BOOT = 3;

/**
 * Variant (ii), diagnostic only: on the first launch, pin a tab, wait, reload window.html and watch it.
 */
const scenario: Scenario = {
  name: 'diagnostic 112 (ii): a reload on the first launch with a pinned tab boots the payload again',
  spec: '112',
  run: async (first, lab) => {
    try {
      await pinMarkTab(first);
      const sampler = new WindowSampler(first, LABEL);
      await sampler.sampleFor(BEFORE_MS);
      sampler.event(await lab.reload());
      const reloadAt = sampler.samples.length;
      await sampler.sampleFor(AFTER_MS, bootedWindow, SAMPLES_AFTER_BOOT);
      sampler.flush();
      const last = sampler.samples.at(-1);
      if (sampler.samples.length === reloadAt || last === undefined || !bootedWindow(last)) {
        throw new Error(`${LABEL}: after the reload the window did not end with #browser and the payload; last sample ${last?.state ?? 'none'}`);
      }
    } finally {
      await noteTabsAndClean(first, LABEL);
    }
  },
};

export default scenario;
