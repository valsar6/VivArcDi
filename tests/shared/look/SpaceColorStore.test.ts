import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { SPACE_COLORS_KEY, SpaceColorStore } from '../../../src/shared/look/SpaceColorStore.js';
import type { SpaceColorEvent } from '../../../src/shared/look/SpaceColorStore.js';
import { MemoryStorage, silentLogger } from '../../modules/reopen/fakes.js';

const BLUE: SpaceColor = { v: 1, scheme: 'auto', handles: [{ x: 0.6, y: 0 }], intensity: 80, grain: 10 };
const PINK: SpaceColor = { v: 1, scheme: 'light', handles: [{ x: 0.9, y: 0 }, { x: 0.8, y: 0.5 }], intensity: 100, grain: 0, preset: 'arcpink' };

test('stores one color per workspace', async () => {
  const storage = new MemoryStorage();
  const store = SpaceColorStore.of(storage, silentLogger());
  await store.set('7', BLUE);
  await store.set('7', PINK);
  await store.set('8', BLUE);
  await store.set(null, BLUE);
  assert.deepEqual([store.get('7'), store.get('8'), store.get(null), store.get('9')], [PINK, BLUE, BLUE, undefined]);
  assert.deepEqual(JSON.parse(storage.getItem(SPACE_COLORS_KEY) ?? ''), { '7': PINK, '8': BLUE, none: BLUE });
  await store.clear('7');
  assert.equal(store.get('7'), undefined);
  assert.deepEqual(Object.keys(JSON.parse(storage.getItem(SPACE_COLORS_KEY) ?? '') as object).sort(), ['8', 'none']);
});

test('reads the saved colors again and skips what is not a color', () => {
  const storage = new MemoryStorage();
  storage.setItem(SPACE_COLORS_KEY, JSON.stringify({ '7': PINK, '8': { ...BLUE, v: 2 }, '9': { ...BLUE, handles: [] }, '10': { ...BLUE, grain: 101 }, '11': 'red' }));
  const store = SpaceColorStore.of(storage, silentLogger());
  assert.deepEqual(['7', '8', '9', '10', '11'].map((id) => store.get(id)), [PINK, undefined, undefined, undefined, undefined]);
});

test('the listeners know which workspace changed and whether the sync did it', async () => {
  const store = SpaceColorStore.of(new MemoryStorage(), silentLogger());
  const events: SpaceColorEvent[] = [];
  const stop = store.onChange((event) => events.push(event));
  await store.set('7', BLUE);
  await store.set(null, BLUE, { fromSync: true });
  await store.clear('7', { fromSync: true });
  stop();
  await store.set('8', BLUE);
  assert.deepEqual(events, [
    { workspace: '7', fromSync: false },
    { workspace: null, fromSync: true },
    { workspace: '7', fromSync: true },
  ]);
});

test('every module of a window shares the same store', () => {
  const storage = new MemoryStorage();
  assert.equal(SpaceColorStore.of(storage, silentLogger()), SpaceColorStore.of(storage, silentLogger()));
});
