import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { hoverNarrowBar } from './scenarios/addressPopups.js';

const FRAME_MS = 16;
const OPEN_WIDTH = 362;
const STALLED_WIDTHS = [48, 153, 153, 260, OPEN_WIDTH];

interface OpeningBar {
  driver: Driver;
  width: () => number;
  hovered: string[];
}

function openingBar(collapsed: boolean): OpeningBar {
  const hovered: string[] = [];
  let width = STALLED_WIDTHS[0] as number;
  let frame = 0;
  const nextFrame = async (): Promise<string> => {
    await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
    width = STALLED_WIDTHS[Math.min(frame, STALLED_WIDTHS.length - 1)] as number;
    frame += 1;
    return JSON.stringify([width]);
  };
  const driver = {
    selector: (key: string) => `#${key}`,
    evaluate: async (source: string) => (source.includes('requestAnimationFrame') ? nextFrame() : collapsed),
    hover: async (css: string) => void hovered.push(css),
    waitFor: async () => undefined,
  } as unknown as Driver;
  return { driver, width: () => width, hovered };
}

test('the hover on a narrow bar waits for the full width when two frames read the same half way', async () => {
  const bar = openingBar(true);
  await hoverNarrowBar(bar.driver);
  assert.deepEqual(bar.hovered, ['#tabBar']);
  assert.equal(bar.width(), OPEN_WIDTH);
});

test('the hover on a narrow bar leaves an open bar alone', async () => {
  const bar = openingBar(false);
  await hoverNarrowBar(bar.driver);
  assert.deepEqual(bar.hovered, []);
});
