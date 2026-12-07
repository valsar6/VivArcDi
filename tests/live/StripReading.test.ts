import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { SETTLE_INTERVAL_MS, SETTLE_MINIMUM_MS, settledStripReading, stripDiffers, stripReading } from './scenarios/stripReading.js';
import type { StripReading, StripSample } from './scenarios/stripReading.js';

const STRIP = { left: 0, top: 100, right: 260, bottom: 882 };

function reading(bottom: number, overflow: number | null): StripReading {
  return { strip: { ...STRIP, bottom }, overflow };
}

test('a strip reading is compared with its reference and both numbers are reported', async () => {
  assert.deepEqual(stripDiffers(reading(882, 695), reading(882, 695)), []);
  assert.deepEqual(stripDiffers(reading(882, 695), reading(882.5, 695.5)), []);

  const lines = stripDiffers(reading(882, 695), reading(802, 775));
  assert.deepEqual(lines, [
    'the strip bottom was 882 and is 802',
    '--vivarcdi-strip-overflow was 695 and is 775',
  ]);

  assert.deepEqual(stripDiffers(reading(882, 695), reading(882, null)), ['--vivarcdi-strip-overflow was 695 and is unset']);

  const driver = {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('--vivarcdi-strip-overflow')) {
        return 695;
      }
      return STRIP;
    },
  } as unknown as Driver;
  assert.deepEqual(await stripReading(driver), { strip: STRIP, overflow: 695 });
});

function sample(bottom: number, overflow: number | null, maxHeight: number | null): StripSample {
  return { ...reading(bottom, overflow), maxHeight };
}

interface Settling {
  driver: Driver;
  waits: number[];
  waitsBeforeSamples: number[][];
  notes: string[];
  steps: { sample: () => Promise<StripSample>; wait: (ms: number) => Promise<void> };
}

function settling(samples: StripSample[]): Settling {
  const waits: number[] = [];
  const waitsBeforeSamples: number[][] = [];
  const notes: string[] = [];
  const queue = [...samples];
  const driver = { note: (text: string): void => void notes.push(text) } as unknown as Driver;
  const steps = {
    sample: async (): Promise<StripSample> => {
      waitsBeforeSamples.push([...waits]);
      return queue.shift() ?? samples.slice(-1)[0]!;
    },
    wait: async (ms: number): Promise<void> => void waits.push(ms),
  };
  return { driver, waits, waitsBeforeSamples, notes, steps };
}

test('a strip reference waits until two readings agree', async () => {
  const atOnce = [SETTLE_MINIMUM_MS, SETTLE_INTERVAL_MS];
  const later = [...atOnce, SETTLE_INTERVAL_MS];
  assert.equal(SETTLE_MINIMUM_MS, 3000);

  const steady = settling([sample(882, 695, 900), sample(882.5, 695.5, 900.5)]);
  assert.deepEqual(await settledStripReading(steady.driver, steady.steps), reading(882.5, 695.5));
  assert.deepEqual(steady.waits, atOnce);
  assert.deepEqual(steady.waitsBeforeSamples, [[SETTLE_MINIMUM_MS], atOnce]);

  const late = settling([sample(882, 695, 625), sample(802, 775, 545), sample(802, 775, 545)]);
  assert.deepEqual(await settledStripReading(late.driver, late.steps), reading(802, 775));
  assert.deepEqual(late.waits, later);
  assert.deepEqual(late.notes, []);

  const frame = settling([sample(882, 695, 900), sample(882, 695, 820), sample(882, 695, 820)]);
  await settledStripReading(frame.driver, frame.steps);
  assert.deepEqual(frame.waits, later);

  const missing = settling([sample(882, 695, null), sample(882, 695, null)]);
  await settledStripReading(missing.driver, missing.steps);
  assert.deepEqual(missing.waits, atOnce);
});

test('a strip reference that does not settle adds a note to the report', async () => {
  const drifting = settling([100, 200, 300, 400].map((bottom) => sample(bottom, 695, 900)));
  const result = await settledStripReading(drifting.driver, drifting.steps);
  assert.deepEqual(result, reading(300, 695));
  assert.deepEqual(drifting.waits, [SETTLE_MINIMUM_MS, SETTLE_INTERVAL_MS, SETTLE_INTERVAL_MS]);
  assert.deepEqual(drifting.notes, ['the strip reference did not settle within 5 s: the strip bottom was 200 and is 300']);
});
