import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POPUP_LIMIT_MS, POPUP_POLL_MS, waitForPopupOpen, waitForPopupWindow, waitForStable } from './scenarios/waits.js';
import type { PopupReading, WaitClock } from './scenarios/waits.js';
import type { Driver } from '../../scripts/live/Driver.js';
import { CLOSE_LIMIT_MS, expectGoneWithin } from './scenarios/popupGone.js';
import { startEscapeTrace } from './scenarios/escapeTrace.js';
import { Script } from 'node:vm';

const FRAME_MS = 16;
const NOTHING: PopupReading = { popup: false, closeButton: false, extensionWebview: false };
const OPENING: PopupReading = { ...NOTHING, closeButton: true };

interface Fake {
  clock: WaitClock;
  elapsed: () => number;
}

function fakeClock(): Fake {
  let now = 0;
  return { clock: { now: () => now, sleep: async (ms) => void (now += ms) }, elapsed: () => now };
}

function sequence<T>(fake: Fake, steps: T[], tick: number): () => Promise<T> {
  let index = 0;
  return async () => {
    const step = steps[Math.min(index, steps.length - 1)] as T;
    index += 1;
    if (tick > 0) {
      await fake.clock.sleep(tick);
    }
    return step;
  };
}

test('the popup wait returns as soon as the popup appears', async () => {
  const fake = fakeClock();
  const opened: PopupReading = { ...OPENING, popup: true };
  const outcome = await waitForPopupWindow(sequence(fake, [NOTHING, OPENING, OPENING, opened], 0), fake.clock);
  assert.deepEqual(outcome, { state: 'appeared' });
  assert.ok(fake.elapsed() < POPUP_LIMIT_MS, `waited ${fake.elapsed()} ms`);
  assert.equal(fake.elapsed(), 3 * POPUP_POLL_MS);
});

test('the popup wait returns the give-up cause when the popup closes', async () => {
  const fake = fakeClock();
  const webview: PopupReading = { ...NOTHING, extensionWebview: true };
  const read = sequence(fake, [OPENING, { ...OPENING, extensionWebview: true }, webview], 0);
  const outcome = await waitForPopupWindow(read, fake.clock);
  assert.deepEqual(outcome, { state: 'gave-up', cause: 'unmatched' });
  assert.ok(fake.elapsed() < POPUP_LIMIT_MS);
  const late = sequence(fakeClock(), [OPENING, { ...NOTHING, popup: true }], 0);
  assert.deepEqual(await waitForPopupWindow(late, fake.clock), { state: 'gave-up', cause: 'unattached' });
  assert.deepEqual(await waitForPopupWindow(sequence(fake, [OPENING, NOTHING], 0), fake.clock), { state: 'gave-up', cause: 'none' });
});

test('a wait helper returns on its condition and fails at its limit', async () => {
  const fake = fakeClock();
  await waitForStable(sequence(fake, ['a', 'b', 'b'], FRAME_MS), fake.clock);
  assert.equal(fake.elapsed(), 3 * FRAME_MS);
  const never = fakeClock();
  let frame = 0;
  const moving = async (): Promise<string> => {
    await never.clock.sleep(FRAME_MS);
    frame += 1;
    return String(frame);
  };
  await assert.rejects(waitForStable(moving, never.clock, 100), /did not settle within 100 ms/);
  assert.ok(never.elapsed() >= 100);
  const early = fakeClock();
  await waitForStable(sequence(early, ['a', 'a', 'b', 'b', 'b', 'b', 'b', 'b'], FRAME_MS), early.clock, 1000, { quietMs: 3 * FRAME_MS });
  assert.equal(early.elapsed(), 6 * FRAME_MS);
  const flicker = fakeClock();
  await assert.rejects(waitForStable(sequence(flicker, ['a', 'a', 'a', 'b', 'b'], FRAME_MS), flicker.clock, 5 * FRAME_MS, { quietMs: 4 * FRAME_MS }), /did not settle within 80 ms/);
  const quiet = fakeClock();
  await assert.rejects(waitForPopupWindow(sequence(quiet, [NOTHING], 0), quiet.clock), /within 6000 ms/);
  assert.equal(quiet.elapsed(), POPUP_LIMIT_MS);
});

test('a layout timeout includes the bounded frame readings', async () => {
  const fake = fakeClock();
  let frame = 0;
  const moving = async (): Promise<string> => {
    await fake.clock.sleep(FRAME_MS);
    frame += 1;
    return JSON.stringify([{ top: frame }, { top: frame + 1 }]);
  };
  await assert.rejects(waitForStable(moving, fake.clock, 500, { collectReadings: true }), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /the layout did not settle within 500 ms; frame readings:/);
    assert.match(error.message, /\[\{"top":\d+\},\{"top":\d+\}\]/);
    assert.equal(error.message.split(' -> ').length, 20);
    return true;
  });
});

test('a page that draws no frame for longer than the limit is still read until it is at rest', async () => {
  const fake = fakeClock();
  const stalls = [4000, FRAME_MS, FRAME_MS];
  let frame = 0;
  const still = async (): Promise<string> => {
    await fake.clock.sleep(stalls[frame] ?? FRAME_MS);
    frame += 1;
    return 'at rest';
  };
  await waitForStable(still, fake.clock, 3000, { collectReadings: true });
  assert.equal(frame, 2);
});

test('a layout that moves after a page without frames still fails', async () => {
  const fake = fakeClock();
  let frame = 0;
  const moving = async (): Promise<string> => {
    await fake.clock.sleep(frame === 0 ? 4000 : FRAME_MS);
    frame += 1;
    return String(frame);
  };
  await assert.rejects(waitForStable(moving, fake.clock, 3000), /did not settle within 3000 ms/);
});

const OPEN_LIMIT_MS = 400;
const WAIT_FAILURE = (limitMs: number): string => `the site info popup did not reach opacity 1 within ${limitMs} ms before the outside click`;

test('the gesture waits until the popup is fully opaque in two frames', async () => {
  const fake = fakeClock();
  await waitForPopupOpen(sequence(fake, [0, 0.3, 0.7, 0.995, 0.4, 1, 1], 10), fake.clock, OPEN_LIMIT_MS, WAIT_FAILURE);
  assert.equal(fake.elapsed(), 70);
});

test('a popup that never reaches opacity 1 fails with the wait message, not the close one', async () => {
  const late = fakeClock();
  await assert.rejects(waitForPopupOpen(sequence(late, [0.2, 0.5, 0.9], FRAME_MS), late.clock, OPEN_LIMIT_MS, WAIT_FAILURE), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'the site info popup did not reach opacity 1 within 400 ms before the outside click');
    assert.doesNotMatch(error.message, /still in the DOM/);
    return true;
  });
  assert.ok(late.elapsed() >= OPEN_LIMIT_MS);
  const absent = fakeClock();
  await assert.rejects(waitForPopupOpen(sequence(absent, [0], FRAME_MS), absent.clock, OPEN_LIMIT_MS, WAIT_FAILURE), /did not reach opacity 1 within 400 ms/);
});

test('a popup that reaches opacity 1 and is not removed fails with the close message, not the wait one', async () => {
  const focusStates = [
    { activeElement: 'button.ToolbarButton-Button', insidePopup: true },
    { activeElement: 'webview#717344923', insidePopup: false },
  ];
  let focusReads = 0;
  const stuck = {
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('requestAnimationFrame')) return 1;
      if (expression.includes('.stop()')) return 'node=original; 0ms keydown Escape trusted=true at window capture | 1ms keydown Escape defaultPrevented=true at window bubble | 2ms untrusted click on button.SiteInfoButton';
      if (expression.includes('insidePopup')) return focusStates[Math.min(focusReads++, focusStates.length - 1)];
      if (expression.includes('innerWidth')) {
        return { popup: true, opacity: 0.97, popups: 1, activeElement: 'body', inner: '1260x1004', outer: '1276x1012' };
      }
      return expression.includes('elementFromPoint') ? { x: 1, y: 1, hit: 'div#browser' } : false;
    },
    press: async (): Promise<void> => undefined,
    click: async (): Promise<void> => undefined,
    clickAt: async (): Promise<void> => undefined,
    selector: (name: string): string => name,
  } as unknown as Driver;
  assert.equal(CLOSE_LIMIT_MS, 1200);
  const expected = {
    Escape: 'the site info popup was still in the DOM 1200 ms after the Escape; DOM at timeout: popup=present, opacity=0.97, popups=1, activeElement=body, inner=1260x1004, outer=1276x1012, focusAfterFocusPopup=button.ToolbarButton-Button inside=true, focusAfterEscape=webview#717344923 inside=false, trace=[node=original; 0ms keydown Escape trusted=true at window capture | 1ms keydown Escape defaultPrevented=true at window bubble | 2ms untrusted click on button.SiteInfoButton]',
    'outside click': 'the site info popup was still in the DOM 1200 ms after the outside click; DOM at timeout: popup=present, opacity=0.97, popups=1, activeElement=body, inner=1260x1004, outer=1276x1012',
  };
  for (const closing of ['Escape', 'outside click'] as const) {
    await assert.rejects(expectGoneWithin(stuck, { what: 'site info', popupCss: '.site-info-popup' }, closing), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, expected[closing]);
      return true;
    });
  }
  assert.equal(focusReads, 2);
});

test('the close failure says when the DOM state cannot be read', async () => {
  const unreadable = {
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('requestAnimationFrame')) return 1;
      if (expression.includes('.stop()')) throw new Error('gone');
      if (expression.includes('insidePopup')) throw new Error('gone');
      if (expression.includes('innerWidth')) throw new Error('gone');
      return expression.includes('elementFromPoint') ? { x: 1, y: 1, hit: 'div#browser' } : false;
    },
    press: async (): Promise<void> => undefined,
    click: async (): Promise<void> => undefined,
    clickAt: async (): Promise<void> => undefined,
    selector: (name: string): string => name,
  } as unknown as Driver;

  await assert.rejects(expectGoneWithin(unreadable, { what: 'site info', popupCss: '.site-info-popup' }, 'Escape'), /DOM at timeout: unreadable, focusAfterFocusPopup=unreadable, focusAfterEscape=unreadable, trace=\[unreadable\]$/);
});

test('the escape trace script is valid page code and a failure to start does not reach the scenario', async () => {
  const seen: string[] = [];
  const driver = { evaluate: async (expression: string): Promise<unknown> => { seen.push(expression); return true; } } as unknown as Driver;
  await startEscapeTrace(driver, '.site-info-popup');
  assert.equal(seen.length, 1);
  assert.doesNotThrow(() => new Script(seen[0] as string));
  const broken = { evaluate: async (): Promise<unknown> => { throw new Error('gone'); } } as unknown as Driver;
  await startEscapeTrace(broken, '.site-info-popup');
});

test('a popup that closes on Escape reports its timeline as a note and one that throws still stops the trace', async () => {
  const notes: string[] = [];
  const calls: string[] = [];
  const closing = {
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('requestAnimationFrame')) return 1;
      if (expression.includes('.stop()')) { calls.push('stop'); return 'node=absent; 0ms original popup removed'; }
      if (expression.includes('insidePopup')) return { activeElement: 'webview#1', insidePopup: false };
      if (expression.includes('floating')) return { attribute: 0, properties: 0 };
      return true;
    },
    press: async (): Promise<void> => undefined,
    note: (text: string): void => void notes.push(text),
    selector: (name: string): string => name,
  } as unknown as Driver;
  await expectGoneWithin(closing, { what: 'site info', popupCss: '.site-info-popup' }, 'Escape').catch(() => undefined);
  assert.deepEqual(notes, ['Escape trace, site info popup: node=absent; 0ms original popup removed']);
  const throwing = {
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('requestAnimationFrame')) return 1;
      if (expression.includes('.stop()')) { calls.push('stop'); return 'node=original; no events'; }
      return true;
    },
    press: async (): Promise<void> => { throw new Error('press failed'); },
    note: (): void => undefined,
    selector: (name: string): string => name,
  } as unknown as Driver;
  await assert.rejects(expectGoneWithin(throwing, { what: 'site info', popupCss: '.site-info-popup' }, 'Escape'), /press failed/);
  assert.equal(calls.length, 2);
});
