import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { keepingBarWidth } from './scenarios/compactBar.js';

const EDGE_OFFSET = 2;
const DRAG_DRIFT = 4;

interface Bar {
  pref: number;
  width: number;
  drags: number;
  follows: boolean;
}

function newBar(pref: number, width: number, follows = true): Bar {
  return { pref, width, drags: 0, follows };
}

function drag(bar: Bar, width: number): void {
  bar.drags += 1;
  if (bar.follows) {
    bar.width = width;
    bar.pref = width - DRAG_DRIFT;
  }
}

function fakeDriver(bar: Bar, notes: string[]): Driver {
  let target = 0;
  const answer = (expression: string): unknown => {
    if (expression.includes('vivaldi.prefs.get')) return bar.pref;
    const stored = /value: JSON\.parse\("(\d+)"\)/.exec(expression);
    if (stored) {
      bar.pref = Number(stored[1]);
      return true;
    }
    const aimed = /box\.x \+ (\d+)/.exec(expression);
    if (aimed) {
      target = Number(aimed[1]) + EDGE_OFFSET;
      return true;
    }
    return expression.includes('getBoundingClientRect().width') ? bar.width : true;
  };
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    drag: async (): Promise<void> => drag(bar, target),
    note: (text: string): void => void notes.push(text),
  } as unknown as Driver;
}

test('the tab bar gets back the width and the width preference it had before a check that dragged it', async () => {
  const bar = newBar(360, 360);

  await keepingBarWidth(fakeDriver(bar, []), async () => drag(bar, 330));

  assert.deepEqual({ width: bar.width, pref: bar.pref }, { width: 360, pref: 360 });
});

test('a check that leaves the tab bar as it was does not drag it', async () => {
  const bar = newBar(360, 360);

  await keepingBarWidth(fakeDriver(bar, []), async () => undefined);

  assert.equal(bar.drags, 0);
});

test('a failed check keeps its error and the tab bar still gets its width back', async () => {
  const bar = newBar(360, 360);
  const notes: string[] = [];

  await assert.rejects(
    keepingBarWidth(fakeDriver(bar, notes), async () => {
      drag(bar, 243);
      throw new Error('the popup did not open');
    }),
    /the popup did not open/,
  );
  assert.deepEqual({ width: bar.width, pref: bar.pref, notes }, { width: 360, pref: 360, notes: [] });
});

test('a tab bar that does not get its width back fails the check', async () => {
  const bar = newBar(360, 360, false);

  await assert.rejects(
    keepingBarWidth(fakeDriver(bar, []), async () => {
      bar.width = 330;
    }),
    /the tab bar is 330 px wide with a width preference of 360 after the scenario, it was 360 px with 360 before/,
  );
});

test('a drag back that fails still gives the tab bar its width preference', async () => {
  const bar = newBar(360, 360);
  const driver = fakeDriver(bar, []);
  driver.drag = async (): Promise<void> => {
    throw new Error('the layout did not settle within 3000 ms');
  };

  await assert.rejects(
    keepingBarWidth(driver, async () => drag(bar, 200)),
    /the layout did not settle/,
  );

  assert.equal(bar.pref, 360);
});
