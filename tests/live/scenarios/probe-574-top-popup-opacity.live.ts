import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, closePopup, inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

interface Sample {
  at: number;
  present: boolean;
  opacity: string | null;
  display: string | null;
  classes: string | null;
  rect: string | null;
  anim: string | null;
  active: string;
}

const WATCH_MS = 1500;
const SAMPLE_MS = 50;
const PLACEMENTS: readonly Placement[] = ['top', 'left'];

function watch(css: string, watchMs: number, sampleMs: number): string {
  return `new Promise((resolve) => {
    const describe = (element) => element
      ? element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + (typeof element.className === 'string' && element.className ? '.' + element.className.split(' ').slice(0, 2).join('.') : '')
      : 'none';
    const samples = [];
    const start = performance.now();
    const read = () => {
      const popup = document.querySelector(${JSON.stringify(css)});
      const box = popup?.getBoundingClientRect();
      const style = popup ? getComputedStyle(popup) : null;
      samples.push({
        at: Math.round(performance.now() - start),
        present: Boolean(popup),
        opacity: style ? Number(style.opacity).toFixed(2) : null,
        display: style ? style.display : null,
        classes: popup ? [...popup.classList].join('.') : null,
        rect: box ? [box.left, box.top, box.right, box.bottom].map(Math.round).join(',') : null,
        anim: popup ? popup.getAnimations().map((animation) => (animation.transitionProperty || animation.animationName || '?') + ':' + animation.playState).join(',') : null,
        active: describe(document.activeElement),
      });
      if (performance.now() - start >= ${watchMs}) { clearInterval(timer); resolve(samples); }
    };
    const timer = setInterval(read, ${sampleMs});
    read();
  })`;
}

function summarize(samples: Sample[]): string {
  const at = (ms: number): Sample | undefined => samples.find((sample) => sample.at >= ms) ?? samples[samples.length - 1];
  const reached = samples.find((sample) => sample.opacity !== null && Number(sample.opacity) >= 1);
  const max = samples.reduce((value, sample) => Math.max(value, sample.opacity === null ? 0 : Number(sample.opacity)), 0);
  const picks = [0, 100, 200, 400, 800].map((ms) => {
    const sample = at(ms);
    return sample === undefined ? 'none' : `+${sample.at} op=${sample.opacity} anim[${sample.anim ?? '-'}] ${sample.classes ?? 'gone'} rect ${sample.rect ?? '-'}`;
  });
  return `reached1=${reached ? `+${reached.at}ms` : 'never'} max=${max.toFixed(2)} active=${samples[0]?.active ?? 'none'} ${picks.join(' | ')}`;
}

const scenario: Scenario = {
  name: 'probe: 574 top popup opacity',
  spec: '080',
  run: async (driver: Driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          let opened = 'opened';
          try {
            await openSiteInfo(driver);
          } catch (error) {
            opened = `open failed: ${error instanceof Error ? error.message : String(error)}`;
          }
          const samples = await driver.evaluate<Sample[]>(watch(ANY_POPUP, WATCH_MS, SAMPLE_MS));
          reports.push(`[${placement}] ${opened} ${summarize(samples)}`);
          await closePopup(driver).catch(() => undefined);
        });
      }
    });
    throw new Error(`PROBE574T ${reports.join('  ====  ')}`);
  },
};

export default scenario;
