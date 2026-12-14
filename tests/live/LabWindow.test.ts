import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Driver } from '../../scripts/live/Driver.js';
import { isNoElementFailure, LAB_WINDOW_SIZE, LabWindow } from '../../scripts/live/LabWindow.js';
import type { WindowGeometry, WindowSize } from '../../scripts/live/LabWindow.js';
import { fakeCdp } from './fakes.js';

const SIZE = { width: 1260, height: 1004 };
const SETTLED: WindowGeometry = { inner: SIZE, outer: SIZE, browser: [0, 0, 1260, 1004] };
const TOO_LARGE: WindowGeometry = { inner: { width: 1990, height: 1060 }, outer: { width: 1990, height: 1060 }, browser: [0, 0, 1990, 1060] };

function labWindow(readings: Array<WindowGeometry | null>, waitMs = 2000): { window: LabWindow; updates: string[] } {
  const updates: string[] = [];
  const { cdp } = fakeCdp((method, params) => {
    const expression = String(params['expression']);
    if (method === 'Runtime.evaluate' && expression.includes('chrome.windows.update')) {
      updates.push(expression);
      return { result: { value: true } };
    }
    if (method === 'Runtime.evaluate') {
      return { result: { value: readings.length > 1 ? readings.shift() : readings[0] } };
    }
    return {};
  });
  return { window: new LabWindow(new Driver(cdp, { browser: '#browser' }), SIZE, waitMs), updates };
}

test('the lab window is pinned to the size the scenarios assume', () => {
  assert.deepEqual(LAB_WINDOW_SIZE, { width: 1260, height: 1004 });
});

test('matches the window only when the page area has the wanted size', () => {
  assert.equal(LabWindow.matches(SETTLED, SIZE), true);
  assert.equal(LabWindow.matches(TOO_LARGE, SIZE), false);
});

test('words give the inner and outer size and the rectangle of the browser', () => {
  assert.equal(LabWindow.words(TOO_LARGE), 'inner 1990x1060, outer 1990x1060, #browser x=0 y=0 1990x1060');
  assert.equal(LabWindow.words({ ...SETTLED, browser: null }), 'inner 1260x1004, outer 1260x1004, #browser missing');
});

test('recognises the failure of a click point that no element covers', () => {
  assert.equal(isNoElementFailure('The centre of .tab at 10, 20 is not over an element'), true);
  assert.equal(isNoElementFailure('The centre of .tab at 10, 20 is covered by div.popup'), false);
});

test('pin sets the window to normal state, then to the size, and waits for window.html', async () => {
  const { window, updates } = labWindow([TOO_LARGE, TOO_LARGE, SETTLED]);

  assert.equal(await window.pin(), true);

  assert.equal(updates.length, 2);
  assert.ok(updates[0]?.includes('{"state":"normal"}'));
  assert.ok(updates[1]?.includes('{"state":"normal","width":1260,"height":1004}'));
});

test('pin fails with the last reading when window.html keeps another size', async () => {
  const { window } = labWindow([TOO_LARGE], 150);

  await assert.rejects(window.pin(), /did not shrink to 1260x1004: inner 1990x1060/);
});

test('pin reports a window the screen keeps smaller than the size', async () => {
  const small: WindowGeometry = { inner: { width: 1260, height: 869 }, outer: { width: 1260, height: 869 }, browser: [0, 0, 1260, 869] };

  assert.equal(await labWindow([small], 150).window.pin(), false);
});

test('inner reads the inner size of the window', async () => {
  assert.deepEqual(await labWindow([TOO_LARGE]).window.inner(), { width: 1990, height: 1060 });
});

function framedWindow(innerFor: (outer: WindowSize) => WindowSize, waitMs = 150): { window: LabWindow; updates: Array<Record<string, unknown>> } {
  const updates: Array<Record<string, unknown>> = [];
  let outer: WindowSize = { width: 1000, height: 800 };
  const { cdp } = fakeCdp((method, params) => {
    const expression = String(params['expression']);
    if (method !== 'Runtime.evaluate') {
      return {};
    }
    if (expression.includes('chrome.windows.update')) {
      const start = expression.indexOf('win.id, ') + 'win.id, '.length;
      const change = JSON.parse(expression.slice(start, expression.indexOf(', () =>', start))) as Record<string, unknown>;
      updates.push(change);
      if (typeof change['width'] === 'number' && typeof change['height'] === 'number') {
        outer = { width: change['width'], height: change['height'] };
      }
      return { result: { value: true } };
    }
    const inner = innerFor(outer);
    return { result: { value: { inner, outer, browser: [0, 0, inner.width, inner.height] } as WindowGeometry } };
  });
  return { window: new LabWindow(new Driver(cdp, { browser: '#browser' }), SIZE, waitMs), updates };
}

test('pin does not compensate when the window has no frame', async () => {
  const { window, updates } = framedWindow((outer) => outer);

  assert.equal(await window.pin(), true);
  assert.deepEqual(updates, [{ state: 'normal' }, { state: 'normal', width: 1260, height: 1004 }]);
});

test('pin asks for the frame more when the window has a 16x8 frame', async () => {
  const { window, updates } = framedWindow(({ width, height }) => ({ width: width - 16, height: height - 8 }));

  assert.equal(await window.pin(), true);
  assert.deepEqual(updates, [
    { state: 'normal' },
    { state: 'normal', width: 1260, height: 1004 },
    { state: 'normal', width: 1276, height: 1012 },
  ]);
});

test('pin measures a 12x6 frame at runtime', async () => {
  const { window, updates } = framedWindow(({ width, height }) => ({ width: width - 12, height: height - 6 }));

  assert.equal(await window.pin(), true);
  assert.deepEqual(updates[2], { state: 'normal', width: 1272, height: 1010 });
});

test('pin returns false when two sizes do not reach the target', async () => {
  const { window, updates } = framedWindow(() => ({ width: 1244, height: 996 }));

  assert.equal(await window.pin(), false);
  assert.equal(updates.length, 3);
});

test('describe reads the window now, or says why it cannot', async () => {
  assert.match(await labWindow([SETTLED]).window.describe(), /^inner 1260x1004, outer 1260x1004/);
  const { cdp } = fakeCdp(() => ({ error: 'gone' }));

  assert.match(await new LabWindow(new Driver(cdp, { browser: '#browser' })).describe(), /^unreadable \(/);
});
