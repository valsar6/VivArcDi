import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const SAMPLE_MS = 50;
const WATCH_MS = 5000;

const WATCH = `new Promise((resolve) => {
  const started = performance.now();
  const samples = [];
  const read = () => {
    const popups = document.querySelectorAll(${JSON.stringify(ANY_POPUP)});
    const popup = popups[0] ?? null;
    const rect = popup ? popup.getBoundingClientRect() : null;
    return {
      t: Math.round(performance.now() - started),
      count: popups.length,
      classes: popup ? popup.className : null,
      opacity: popup ? getComputedStyle(popup).opacity : null,
      rect: rect ? [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)] : null,
      focus: document.activeElement ? document.activeElement.tagName : null,
    };
  };
  window.__escapeProbeStart = started;
  const timer = setInterval(() => {
    samples.push(read());
    if (performance.now() - started >= ${WATCH_MS}) { clearInterval(timer); resolve(samples); }
  }, ${SAMPLE_MS});
})`;

interface Sample {
  t: number;
  count: number;
  classes: string | null;
  opacity: string | null;
  rect: number[] | null;
  focus: string | null;
}

function changes(samples: Sample[]): string[] {
  const lines: string[] = [];
  let last = '';
  for (const sample of samples) {
    const { t, ...rest } = sample;
    const key = JSON.stringify(rest);
    if (key !== last) {
      lines.push(`${t}ms ${key}`);
      last = key;
    }
  }
  return lines;
}

const scenario: Scenario = {
  name: 'probe: site info popup after Escape',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        await openSiteInfo(driver);
        await driver.evaluate(FOCUS_POPUP);
        const watching = driver.evaluate<Sample[]>(WATCH);
        await new Promise((resolve) => setTimeout(resolve, 100));
        await driver.press('Escape');
        const samples = await watching;
        const last = [...samples].reverse().find((sample) => sample.count > 0);
        const gone = samples.find((sample) => sample.t > 100 && sample.count === 0);
        throw new Error(`PROBE samples=${samples.length} lastPresent=${last ? last.t : 'never'}ms firstGone=${gone ? gone.t : 'never'}ms changes: ${changes(samples).join(' | ')}`);
      });
    });
  },
};

export default scenario;
