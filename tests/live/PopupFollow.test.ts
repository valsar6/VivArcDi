import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followProblems, START } from './scenarios/popupWindows.js';

const SIZE = { width: 1260, height: 1004 };
const ANCHOR = { left: 100, top: 40, right: 122, bottom: 62 };
const UNDER = { left: 100, top: 66, right: 400, bottom: 366 };
const WANTED = 35;

function shifted(rect: typeof ANCHOR, by: number): typeof ANCHOR {
  return { ...rect, top: rect.top + by, bottom: rect.bottom + by };
}

test('followProblems accepts a window under a button that stayed fixed while the list scrolled', () => {
  assert.deepEqual(followProblems({ popup: UNDER, anchor: ANCHOR, scrollTop: WANTED }, WANTED, SIZE, START), []);
});

test('followProblems accepts a window that moved with its button', () => {
  const after = { popup: shifted(UNDER, -5), anchor: shifted(ANCHOR, -5), scrollTop: WANTED };
  assert.deepEqual(followProblems(after, WANTED, SIZE, START), []);
});

test('followProblems reports a window left behind by its button', () => {
  const problems = followProblems({ popup: UNDER, anchor: shifted(ANCHOR, -40), scrollTop: WANTED }, WANTED, SIZE, START);
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /44 px from the bottom of its button/);
});

test('followProblems reports a list that did not reach the wanted scroll', () => {
  const problems = followProblems({ popup: UNDER, anchor: ANCHOR, scrollTop: 30 }, WANTED, SIZE, START);
  assert.deepEqual(problems, ['the tab list reads scrollTop 30, not 35']);
});
