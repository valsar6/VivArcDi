import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnProblems, expectNoProblems, movedProblems, placementOf } from './scenarios/folderPlacement.js';

const BAR = { left: 0, top: 0, right: 268, bottom: 800 };
const TILES = { left: 8, top: 60, right: 260, bottom: 160 };
const SECTION = { left: 8, top: 168, right: 260, bottom: 260 };

test('reads where the folders section sits against the favorites grid and the tab bar', () => {
  assert.deepEqual(placementOf(TILES, SECTION, BAR), { below: 8, inset: 8, overflow: -8 });
});

test('accepts a section below the grid and inside the width of the tab bar', () => {
  assert.deepEqual(columnProblems(placementOf(TILES, SECTION, BAR)), []);
});

test('reports a section that starts above the bottom of the grid or runs out of the bar', () => {
  const above = columnProblems(placementOf(TILES, { ...SECTION, top: 120 }, BAR));
  assert.equal(above.length, 1);
  assert.match(above[0] ?? '', /above the bottom of the Favorites grid/);
  const wide = columnProblems(placementOf(TILES, { ...SECTION, right: 300 }, BAR));
  assert.equal(wide.length, 1);
  assert.match(wide[0] ?? '', /outside the tab bar/);
});

test('says nothing when the section keeps its place and names what moved when it does not', () => {
  const before = placementOf(TILES, SECTION, BAR);
  assert.deepEqual(movedProblems(before, placementOf(TILES, { ...SECTION, top: 168.5 }, BAR), 'after a resize'), []);
  const moved = movedProblems(before, placementOf(TILES, { ...SECTION, top: 200, left: 20 }, BAR), 'after a resize');
  assert.equal(moved.length, 2);
  assert.match(moved[0] ?? '', /after a resize/);
});

test('throws with every problem and the moment it was seen, and returns when there is none', () => {
  assert.doesNotThrow(() => expectNoProblems([], 'with auto-hide'));
  assert.throws(() => expectNoProblems(['one', 'two'], 'with auto-hide'), /with auto-hide: one; two/);
});
