import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAVORITES_GRID_OPTIONS } from '../../../src/modules/favorites/FavoritesGridOptions.js';
import { GridLayout } from '../../../src/modules/favorites/GridLayout.js';
import { asElement, FakeNode } from './fakes.js';

const settings = { maxColumns: 3, tileMinWidth: 64, tileHeight: 44, gap: 6 };

class FakeResizeObserver {
  public static last: FakeResizeObserver | null = null;

  public callback: (entries: Array<{ contentRect: { width: number } }>) => void;
  public observed: unknown[] = [];

  constructor(callback: (entries: Array<{ contentRect: { width: number } }>) => void) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }

  public observe(element: unknown): void {
    this.observed.push(element);
  }

  public disconnect(): void {
    this.observed = [];
  }

  public resize(width: number): void {
    this.callback([{ contentRect: { width } }]);
  }
}

const observerClass = FakeResizeObserver as unknown as typeof ResizeObserver;

test('a full row never has more than three columns', () => {
  assert.equal(GridLayout.columnsFor(220, 12, settings), 3);
  assert.equal(GridLayout.columnsFor(600, 12, settings), 3);
  assert.equal(GridLayout.columnsFor(0, 12, settings), 3);
});

test('fewer tiles than columns stretch to fill the row', () => {
  assert.equal(GridLayout.columnsFor(600, 2, settings), 2);
  assert.equal(GridLayout.columnsFor(600, 1, settings), 1);
  assert.equal(GridLayout.columnsFor(600, 0, settings), 1);
});

test('four tiles make a square of two columns', () => {
  assert.equal(GridLayout.columnsFor(600, 4, settings), 2);
  assert.equal(GridLayout.columnsFor(600, 5, settings), 3);
  assert.equal(GridLayout.columnsFor(600, 6, settings), 3);
  assert.equal(GridLayout.columnsFor(600, 7, settings), 3);
});

const rowsOf = (tiles: number): number[] => {
  const columns = GridLayout.columnsFor(600, tiles, settings);
  const rows: number[] = [];
  for (let placed = 0; placed < tiles; placed += columns) {
    rows.push(Math.min(columns, tiles - placed));
  }
  return rows;
};

test('adding tiles one by one from one to seven goes 1, 2, 3, 2+2, 3+2, 3+3, 3+3+1', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(rowsOf), [[1], [2], [3], [2, 2], [3, 2], [3, 3], [3, 3, 1]]);
});

test('a tab bar too narrow for three tiles gets fewer columns', () => {
  assert.equal(GridLayout.columnsFor(150, 12, settings), 2);
  assert.equal(GridLayout.columnsFor(60, 12, settings), 1);
});

test('follow sets the grid variables and tracks resizes and tile counts', () => {
  const strip = new FakeNode();
  strip.clientWidth = 600;
  const layout = new GridLayout(settings, observerClass);
  layout.follow(asElement(strip), 5);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '3');
  assert.equal(strip.properties.get('--vivarcdi-favorites-tile-height'), '44px');
  assert.equal(strip.properties.get('--vivarcdi-favorites-gap'), '6px');
  FakeResizeObserver.last?.resize(140);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '2');
  FakeResizeObserver.last?.resize(600);
  layout.follow(asElement(strip), 2);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '2');
});

test('release removes the variables and stops observing', () => {
  const strip = new FakeNode();
  const layout = new GridLayout(settings, observerClass);
  layout.follow(asElement(strip));
  const observer = FakeResizeObserver.last;
  layout.follow(null);
  assert.equal(strip.properties.size, 0);
  assert.deepEqual(observer?.observed, []);
});

test('never lays out more than three columns', () => {
  const defaults = FAVORITES_GRID_OPTIONS.defaults;
  for (const width of [0, 100, 220, 400, 1000, 5000]) {
    for (const tiles of [1, 3, 4, 12, 100]) {
      assert.ok(GridLayout.columnsFor(width, tiles, defaults) <= 3, `${tiles} tiles in ${width}px`);
    }
  }
  assert.equal(GridLayout.columnsFor(5000, 100, defaults), 3);
  assert.equal(GridLayout.columnsFor(5000, 100, { ...defaults, maxColumns: 3, tileMinWidth: 1 }), 3);
});

test('follow adds the tile a drop will leave to the column count', () => {
  const strip = new FakeNode();
  strip.clientWidth = 600;
  const layout = new GridLayout(settings, observerClass);
  layout.follow(asElement(strip), 3);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '3');
  layout.follow(asElement(strip), 3, 1);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '2');
  layout.follow(asElement(strip), 3, 0);
  assert.equal(strip.properties.get('--vivarcdi-favorites-columns'), '3');
});

test('the grid writes its layout only when it changes', () => {
  const strip = new FakeNode();
  strip.clientWidth = 600;
  const writes: string[] = [];
  const set = strip.style.setProperty.bind(strip.style);
  strip.style.setProperty = (name: string, value: string): Map<string, string> => {
    writes.push(name);
    return set(name, value);
  };
  const layout = new GridLayout(settings, observerClass);
  layout.follow(asElement(strip), 5);
  assert.deepEqual(writes, ['--vivarcdi-favorites-tile-height', '--vivarcdi-favorites-gap', '--vivarcdi-favorites-columns']);
  writes.length = 0;
  layout.follow(asElement(strip), 5);
  assert.deepEqual(writes, []);
  layout.follow(asElement(strip), 2);
  assert.deepEqual(writes, ['--vivarcdi-favorites-columns']);
});
