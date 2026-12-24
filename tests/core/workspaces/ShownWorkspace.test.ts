import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShapeGuards } from '../../../src/core/boot/ShapeGuards.js';
import { ShownWorkspace } from '../../../src/core/workspaces/ShownWorkspace.js';
import type { Fiber } from '../../../src/core/dom/ReactFiber.js';
import { shownInterface } from './shownInterface.js';

test('reads the id of a number or a string held above the tab bar', () => {
  const ui = shownInterface({ workspaceId: 7 });
  assert.equal(ui.reader.read(), '7');
  ui.show({ workspaceId: 'abc' });
  assert.equal(ui.reader.read(), 'abc');
});

test('reads no workspace from an undefined or null id', () => {
  const ui = shownInterface({ workspaceId: undefined });
  assert.equal(ui.reader.read(), null);
  ui.show({ workspaceId: null });
  assert.equal(ui.reader.read(), null);
});

test('cannot read an id of another kind, a missing property or a missing element', () => {
  const ui = shownInterface({ workspaceId: {} });
  assert.equal(ui.reader.read(), undefined);
  ui.show({ workspaceId: '' });
  assert.equal(ui.reader.read(), undefined);
  ui.show({ other: 1 });
  assert.equal(ui.reader.read(), undefined);
  ui.remove();
  assert.equal(ui.reader.read(), undefined);
});

test('cannot read when the selector is not in the catalog', () => {
  const reader = new ShownWorkspace({} as Document, {
    get: (): never => {
      throw new Error('undefined selector');
    },
  });
  assert.equal(reader.read(), undefined);
  assert.equal(reader.holds(), true);
});

test('reads the committed state of the instance, not a stale copy of the fiber', () => {
  const stale: Fiber = { stateNode: { state: { workspaceId: 1 } } };
  const committed: Fiber & { alternate: Fiber } = { memoizedState: { workspaceId: 1 }, stateNode: { state: { workspaceId: 2 } }, alternate: stale };
  const ui = shownInterface({});
  ui.mount({ return: committed });
  assert.equal(ui.reader.read(), '2');
});

test('a frame with no change calls nothing', () => {
  const ui = shownInterface({ workspaceId: 7 });
  let changes = 0;
  const stop = ui.reader.follow(() => void (changes += 1));
  ui.mutate();
  ui.frame();
  assert.equal(changes, 0);
  ui.show({ workspaceId: 8 });
  ui.mutate();
  ui.mutate();
  ui.frame();
  assert.equal(changes, 1);
  stop();
  assert.equal(ui.watching(), false);
});

test('stopping drops the waiting frame', () => {
  const ui = shownInterface({ workspaceId: 7 });
  let changes = 0;
  const stop = ui.reader.follow(() => void (changes += 1));
  ui.show({ workspaceId: 8 });
  ui.mutate();
  stop();
  ui.frame();
  assert.equal(changes, 0);
});

test('follows without an observer when the window has none', () => {
  const reader = new ShownWorkspace({ querySelector: (): null => null, body: {} } as unknown as Document, { get: (name): string => name });
  reader.follow(() => undefined)();
});

test('reports a Vivaldi without the shown workspace state', () => {
  const warnings: unknown[] = [];
  const guards = new ShapeGuards({ warn: (message: string): void => void warnings.push(message) });
  const ui = shownInterface({ other: 1 });
  guards.add(ui.reader);
  assert.deepEqual(guards.run(), [{ name: 'shown-workspace', expects: ui.reader.expects }]);

  ui.show({ workspaceId: undefined });
  assert.deepEqual(guards.run(), []);
  ui.remove();
  assert.deepEqual(guards.run(), [], 'a missing element is the business of the selector check');
  ui.mount(null);
  assert.deepEqual(guards.run(), [], 'a missing fiber is the business of the React probe');
});
