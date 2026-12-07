import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { closePopup } from './scenarios/addressPopups.js';
import { describeClose, expectClosed } from './scenarios/closeOutcome.js';
import type { CloseOutcome } from './scenarios/closeOutcome.js';
import { closeWindow, expectGone, popupCss } from './scenarios/popupWindows.js';

const SITE_POPUP = '.site-info-popup';
const STRIP = '.tab-strip';
const RECT = { left: 10, top: 20, right: 110, bottom: 220 };

interface Fake {
  driver: Driver;
  calls: string[];
}

function fakeDriver(closesAfter: string | null): Fake {
  const calls: string[] = [];
  const closed = (): boolean => closesAfter !== null && calls.includes(closesAfter);
  const driver = {
    selector: (name: string): string => (name === 'tabStrip' ? STRIP : SITE_POPUP),
    press: async (key: string): Promise<void> => void calls.push(`press ${key}`),
    click: async (css: string): Promise<void> => void calls.push(`click ${css}`),
    hover: async (): Promise<void> => undefined,
    waitFor: async (): Promise<void> => {
      if (!closed()) {
        throw new Error('timeout');
      }
    },
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('dispatchEvent')) {
        calls.push('synthetic press');
        return true;
      }
      return RECT;
    },
  } as unknown as Driver;
  return { driver, calls };
}

test('closePopup reports the gesture that closed the popup', async () => {
  const { driver, calls } = fakeDriver('press Escape');

  const outcome = await closePopup(driver);

  assert.deepEqual(calls, ['press Escape']);
  assert.equal(outcome.closed, true);
  assert.equal(outcome.gesture, 'Escape');
  assert.deepEqual(outcome.tried, ['Escape']);
  assert.equal(describeClose(outcome), 'closed by Escape');
});

test('closeWindow reports a popup that stays open', async () => {
  const stuck = fakeDriver(null);

  const outcome = await closeWindow(stuck.driver, 'site');

  assert.equal(outcome.closed, false);
  assert.deepEqual(outcome.tried, ['synthetic press', 'driver click']);
  assert.deepEqual(stuck.calls, ['synthetic press', `click ${STRIP}`]);
  assert.equal(outcome.stayed?.kind, 'site window');
  assert.deepEqual(outcome.stayed?.rect, RECT);
  assert.equal(popupCss(stuck.driver, 'site'), SITE_POPUP);
  assert.match(describeClose(outcome), /still open: site window at .* after synthetic press, driver click/);

  const clicked = fakeDriver(`click ${STRIP}`);
  const second = await closeWindow(clicked.driver, 'site');

  assert.equal(second.closed, true);
  assert.equal(second.gesture, 'driver click');
  assert.deepEqual(second.tried, ['synthetic press', 'driver click']);
});

test('a popup that would not close is named in the error', async () => {
  const closed: CloseOutcome = { closed: true, gesture: 'Escape', tried: ['Escape'], stayed: null };
  const open: CloseOutcome = {
    closed: false,
    gesture: null,
    tried: ['synthetic press', 'driver click'],
    stayed: { kind: 'site window', rect: RECT },
  };

  assert.doesNotThrow(() => expectClosed(closed));
  assert.throws(
    () => expectClosed(open, 'site popup'),
    (error: Error) =>
      error.message.includes('would not close') &&
      error.message.includes('site window') &&
      error.message.includes(JSON.stringify(RECT)) &&
      error.message.includes('synthetic press, driver click'),
  );

  const stuck = fakeDriver(null);
  await assert.rejects(expectGone(stuck.driver, 'extension', 'a click on the page'), (error: Error) =>
    error.message.includes('would not close') &&
    error.message.includes('still open: extension window') &&
    error.message.includes(JSON.stringify(RECT)) &&
    error.message.includes('after a click on the page') &&
    !error.message.includes('is still open after'),
  );
});

test('a popup that stays open after Escape reports the focused element', async () => {
  const focused = 'input.UrlBar-UrlField';
  const stuck = fakeDriver(null);
  const driver = {
    press: async (): Promise<void> => undefined,
    waitFor: stuck.driver.waitFor.bind(stuck.driver),
    evaluate: async (expression: string): Promise<unknown> => (expression.includes('activeElement') ? focused : RECT),
  } as unknown as Driver;

  const outcome = await closePopup(driver);

  assert.deepEqual(outcome.tried, ['Escape']);
  assert.equal(
    describeClose(outcome),
    `still open: address popup at ${JSON.stringify(RECT)} after Escape; the focus is on ${focused}`,
  );
});
