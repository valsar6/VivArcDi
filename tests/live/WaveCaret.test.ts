import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoverUntilUnderPointer } from './scenarios/settingsButton.js';
import type { Pointer } from './scenarios/settingsButton.js';

const ROW = '[data-vivarcdi-wave-row="swell"]';

interface Page {
  now: number;
  frameMs: number;
  hoveredAt: number;
  hovers: number;
}

function pointerOn(page: Page): Pointer {
  return {
    hover: async (): Promise<void> => void (page.hovers += 1),
    nextFrame: async (): Promise<void> => void (page.now += page.frameMs),
    isUnder: async (): Promise<boolean> => page.now >= page.hoveredAt,
    seen: async (): Promise<string> => 'webview#1',
    now: (): number => page.now,
  };
}

test('a wave row that gets the pointer after a page without frames is accepted', async () => {
  const page: Page = { now: 0, frameMs: 5000, hoveredAt: 5000, hovers: 0 };

  await hoverUntilUnderPointer(pointerOn(page), ROW);

  assert.equal(page.hovers, 1);
});

test('a wave row that never gets the pointer names what is under it', async () => {
  const page: Page = { now: 0, frameMs: 100, hoveredAt: Infinity, hovers: 0 };

  await assert.rejects(hoverUntilUnderPointer(pointerOn(page), ROW), /did not get the pointer within 10000 ms and 100 tries; webview#1 is at its centre/);
});
