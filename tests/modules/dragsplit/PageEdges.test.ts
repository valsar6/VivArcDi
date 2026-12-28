import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Box, Edge } from '../../../src/modules/dragsplit/PageEdges.js';
import { PageEdges } from '../../../src/modules/dragsplit/PageEdges.js';

const BOX: Box = { left: 100, top: 50, width: 900, height: 600 };
const ALL: readonly Edge[] = ['left', 'right', 'top', 'bottom'];

test('picks the closest edge of the page', () => {
  assert.equal(PageEdges.closest({ x: 120, y: 350 }, BOX, ALL), 'left');
  assert.equal(PageEdges.closest({ x: 980, y: 350 }, BOX, ALL), 'right');
  assert.equal(PageEdges.closest({ x: 550, y: 60 }, BOX, ALL), 'top');
  assert.equal(PageEdges.closest({ x: 550, y: 640 }, BOX, ALL), 'bottom');
  assert.equal(PageEdges.closest({ x: 130, y: 60 }, BOX, ALL), 'top');
  assert.equal(PageEdges.closest({ x: 110, y: 200 }, BOX, ALL), 'left');
});

test('shows no drop area in the middle of the page', () => {
  assert.equal(PageEdges.closest({ x: 550, y: 350 }, BOX, ALL), null);
  assert.equal(PageEdges.closest({ x: 400, y: 250 }, BOX, ALL), null);
  assert.equal(PageEdges.closest({ x: 50, y: 350 }, BOX, ALL), null);
  assert.equal(PageEdges.closest({ x: 550, y: 700 }, BOX, ALL), null);
});

test('page edges stop at one third of the page', () => {
  assert.equal(PageEdges.closest({ x: 100 + 299, y: 350 }, BOX, ALL), 'left');
  assert.equal(PageEdges.closest({ x: 100 + 300, y: 350 }, BOX, ALL), null);
});

test('page edges leave out an edge that is not allowed before they choose', () => {
  const rowSplit: readonly Edge[] = ['left', 'right'];
  assert.equal(PageEdges.closest({ x: 200, y: 60 }, BOX, rowSplit), 'left');
  assert.equal(PageEdges.closest({ x: 550, y: 60 }, BOX, rowSplit), null);
  assert.equal(PageEdges.closest({ x: 120, y: 350 }, BOX, []), null);
});

test('page edges give a tie to left, right, top, bottom in that order', () => {
  const square: Box = { left: 0, top: 0, width: 300, height: 300 };
  assert.equal(PageEdges.closest({ x: 50, y: 50 }, square, ALL), 'left');
  assert.equal(PageEdges.closest({ x: 250, y: 50 }, square, ALL), 'right');
  assert.equal(PageEdges.closest({ x: 250, y: 50 }, square, ['top', 'bottom']), 'top');
  assert.equal(PageEdges.closest({ x: 50, y: 250 }, square, ['bottom', 'top']), 'bottom');
  assert.equal(PageEdges.closest({ x: 250, y: 250 }, square, ['bottom', 'top', 'right']), 'right');
});
