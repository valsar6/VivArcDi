import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PopupPlacement } from '../../../../src/modules/addressactions/popups/PopupPlacement.js';

const window = { width: 1000, height: 800 };
const size = { width: 300, height: 200 };

test('popup placement puts the window below the anchor', () => {
  const anchor = { left: 20, top: 40, right: 60, bottom: 70 };
  const placement = PopupPlacement.compute({ anchor, size, window, side: 'start' });
  assert.deepEqual(placement, { left: 20, top: 74, maxHeight: 784, flipped: false });
});

test('popup placement flips above and clamps in the window', () => {
  const low = { left: 20, top: 700, right: 60, bottom: 730 };
  const flipped = PopupPlacement.compute({ anchor: low, size, window, side: 'start' });
  assert.equal(flipped.flipped, true);
  assert.equal(flipped.top, 496);
  const tall = PopupPlacement.compute({
    anchor: { left: 980, top: 300, right: 990, bottom: 330 },
    size: { width: 300, height: 900 },
    window,
    side: 'start',
  });
  assert.equal(tall.maxHeight, 784);
  assert.equal(tall.top, 8);
  assert.equal(tall.left, 692);
});

test('popup placement aligns to the end for a sidebar on the right', () => {
  const anchor = { left: 900, top: 40, right: 940, bottom: 70 };
  const placement = PopupPlacement.compute({ anchor, size, window, side: 'end' });
  assert.equal(placement.left, 640);
  const edge = PopupPlacement.compute({
    anchor: { left: 0, top: 40, right: 40, bottom: 70 },
    size,
    window,
    side: 'end',
  });
  assert.equal(edge.left, 8);
});

test('popup placement below is the default and stays under the anchor', () => {
  const anchor = { left: 20, top: 40, right: 60, bottom: 70 };
  const explicit = PopupPlacement.compute({ anchor, size, window, side: 'start', align: 'below' });
  const defaulted = PopupPlacement.compute({ anchor, size, window, side: 'start' });
  assert.deepEqual(explicit, defaulted);
});

test('popup placement over starts on the anchor top and never flips', () => {
  const anchor = { left: 20, top: 40, right: 60, bottom: 70 };
  const over = PopupPlacement.compute({ anchor, size, window, side: 'start', align: 'over' });
  assert.deepEqual(over, { left: 20, top: 40, maxHeight: 784, flipped: false });
  const low = { left: 20, top: 700, right: 60, bottom: 730 };
  const clamped = PopupPlacement.compute({ anchor: low, size, window, side: 'start', align: 'over' });
  assert.equal(clamped.flipped, false);
  assert.equal(clamped.top, 592);
});

test('popup placement over aligns to the end for a sidebar on the right', () => {
  const anchor = { left: 900, top: 40, right: 940, bottom: 70 };
  const over = PopupPlacement.compute({ anchor, size, window, side: 'end', align: 'over' });
  assert.equal(over.left, 640);
  const edge = PopupPlacement.compute({
    anchor: { left: 0, top: 40, right: 40, bottom: 70 },
    size,
    window,
    side: 'end',
    align: 'over',
  });
  assert.equal(edge.left, 8);
});
