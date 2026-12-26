import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { WAVE_COMPACT_ATTRIBUTE } from '../../src/modules/toolbarwaves/CompactWaveMark.js';
import { CompactBar } from './scenarios/compactBar.js';

test('the compact bar is checked only after the compact mark is on the body', async () => {
  const waits: string[] = [];
  const driver = {
    selector: (name: string): string => `.${name}`,
    evaluate: async (): Promise<unknown> => [],
    waitFor: async (expression: string): Promise<void> => void waits.push(expression),
    waitForElement: async (css: string): Promise<void> => void waits.push(css),
  } as unknown as Driver;
  let before: string[] = [];

  await CompactBar.run(driver, async () => {
    before = [...waits];
  });

  assert.ok(
    before.some((wait) => wait.includes(WAVE_COMPACT_ATTRIBUTE)),
    `waited only for ${before.join('; ')}`,
  );
});
