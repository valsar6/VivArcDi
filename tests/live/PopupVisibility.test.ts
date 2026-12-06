import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHidden } from './scenarios/popupVisibility.js';
import type { PopupFacts } from './scenarios/popupVisibility.js';

const WINDOW = { width: 1280, height: 800 };

function facts(change: Partial<PopupFacts>): PopupFacts {
  return {
    present: true,
    width: 300,
    height: 200,
    hiddenBy: null,
    centre: { x: 640, y: 400 },
    window: WINDOW,
    hit: 'div#popup',
    hitInside: true,
    ...change,
  };
}

test('hiddenReason tells outside the window from a clip', () => {
  const outside = classifyHidden(facts({ centre: { x: -12, y: 300 }, hit: null, hitInside: false }));

  assert.ok(outside?.includes('outside the window'));
  assert.ok(outside?.includes('(-12,300)'));
  assert.ok(outside?.includes('1280x800'));
  assert.ok(!outside?.includes('clip'));

  const below = classifyHidden(facts({ centre: { x: 100, y: 800 }, hit: null, hitInside: false }));
  assert.ok(below?.includes('outside the window'));

  const empty = classifyHidden(facts({ hit: null, hitInside: false }));
  assert.ok(empty?.includes('nothing is at the centre'));
  assert.ok(!empty?.includes('clip'));
});

test('hiddenReason names the element that covers the popup', () => {
  const covered = classifyHidden(facts({ hit: 'div.overlay', hitInside: false }));

  assert.ok(covered?.includes('covered by div.overlay'));
  assert.equal(classifyHidden(facts({})), null);
  assert.equal(classifyHidden(facts({ present: false })), 'the popup is not in the DOM');
  assert.equal(classifyHidden(facts({ width: 0, height: 20 })), 'the popup has no size: 0x20');
  assert.equal(classifyHidden(facts({ hiddenBy: 'opacity 0 on div.wrapper' })), 'the popup is hidden by opacity 0 on div.wrapper');
});
