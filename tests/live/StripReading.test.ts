import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { stripDiffers, stripReading } from './scenarios/stripReading.js';
import type { StripReading } from './scenarios/stripReading.js';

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
