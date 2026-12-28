import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { DragSplit } from '../../../src/modules/dragsplit/DragSplit.js';
import { ROW_DRAG_END, ROW_DRAG_MOVE, ROW_DRAG_RELEASE, ROW_DRAG_START } from '../../../src/shared/dragdrop/RowDragEvents.js';
import type { RowDragDetail } from '../../../src/shared/dragdrop/RowDragEvents.js';
import { SilentSink } from '../../loader/fakes.js';
import { bookmarkAt, FakeDocument, FakeNode, FakeWindowTabs, ManualFrames, tab, tilingOf, ADDRESS } from './fakes.js';

const BOX = { left: 100, top: 50, width: 900, height: 600 };
const SIDEBAR = { x: 20, y: 350 };
const LEFT = { x: 120, y: 350 };
const MIDDLE = { x: 550, y: 350 };

interface Setup {
  module: DragSplit;
  document: FakeDocument;
  container: FakeNode;
  fake: FakeWindowTabs;
  frames: ManualFrames;
  sink: SilentSink;
}

let frames = new ManualFrames();
const globals = globalThis as unknown as Record<string, unknown>;
let saved: Record<string, unknown> = {};

beforeEach(() => {
  frames = new ManualFrames();
  saved = { requestAnimationFrame: globals['requestAnimationFrame'], cancelAnimationFrame: globals['cancelAnimationFrame'] };
  globals['requestAnimationFrame'] = frames.timing.schedule;
  globals['cancelAnimationFrame'] = frames.timing.cancel;
});

afterEach(() => {
  Object.assign(globals, saved);
});

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function setUp(options: { available?: boolean; container?: boolean } = {}): Setup {
  const fake = new FakeWindowTabs([tab(1, { active: true }), tab(2, { bookmarkId: 'b1' }), tab(3, { favoriteId: 'f1' })]);
  fake.available = options.available ?? true;
  const document = new FakeDocument();
  const container = new FakeNode();
  container.rectangle = { ...BOX };
  document.container = options.container === false ? null : container;
  const sink = new SilentSink();
  const context = {
    document,
    selectors: new SelectorCatalog({ webviewContainer: '#webview-container' }, 'test'),
    logger: new Logger('test', sink),
    tabs: fake,
    runtime: { currentWindowData: async (): Promise<undefined> => undefined },
    activeWorkspace: { current: null },
    bookmarkWriter: { get: bookmarkAt(ADDRESS) },
    notices: { show: (): void => undefined },
  } as unknown as ModuleContext;
  const module = new DragSplit();
  module.start(context);
  return { module, document, container, fake, frames, sink };
}

const detail = (point: { x: number; y: number }, kind: RowDragDetail['kind'] = 'link', id = 'b1'): { detail: RowDragDetail } => ({
  detail: { kind, id, ...point },
});
const release = (setup: Setup, point: { x: number; y: number }, kind: RowDragDetail['kind'] = 'link', id = 'b1'): boolean => {
  let prevented = false;
  setup.document.dispatch(ROW_DRAG_RELEASE, { ...detail(point, kind, id), preventDefault: (): void => void (prevented = true) });
  return prevented;
};
const warnings = (setup: Setup): number => setup.sink.lines.filter((line) => line[0] === 'warn').length;

test('shows no drop area when tiling is not available', async () => {
  const setup = setUp({ available: false });
  assert.equal(warnings(setup), 1);
  assert.equal(setup.document.listenerCount(), 0);
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  await settle();
  assert.equal(setup.container.children.length, 0);
  assert.deepEqual(setup.fake.calls, []);
  setup.module.stop();
});

test('a drag of a tab of today shows no drop area and changes no tab', async () => {
  const setup = setUp();
  setup.document.dispatch('mousedown', { button: 0, clientX: SIDEBAR.x, clientY: SIDEBAR.y });
  setup.document.dispatch('mousemove', { buttons: 1, clientX: LEFT.x, clientY: LEFT.y });
  setup.document.dispatch('mouseup', { button: 0, clientX: LEFT.x, clientY: LEFT.y });
  await settle();
  assert.equal(setup.container.children.length, 0);
  assert.deepEqual(setup.fake.calls, []);
  setup.module.stop();
});

test('a link dragged to an edge of the page is dropped there and the overlay goes with the drag', async () => {
  const setup = setUp();
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  assert.equal(setup.container.children.length, 1);
  await settle();
  setup.document.dispatch(ROW_DRAG_MOVE, detail(LEFT));
  setup.frames.flush();
  assert.equal(release(setup, LEFT), true);
  await settle();
  assert.equal(tilingOf(setup.fake.find(2))?.index, 0);
  assert.equal(tilingOf(setup.fake.find(1))?.index, 1);
  setup.document.dispatch(ROW_DRAG_END, detail(LEFT));
  assert.equal(setup.container.children.length, 0);
  setup.module.stop();
});

test('a tile dragged to an edge of the page is dropped there', async () => {
  const setup = setUp();
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR, 'tile', 'f1'));
  await settle();
  setup.document.dispatch(ROW_DRAG_MOVE, detail({ x: 980, y: 350 }, 'tile', 'f1'));
  assert.equal(release(setup, { x: 980, y: 350 }, 'tile', 'f1'), true);
  await settle();
  assert.equal(tilingOf(setup.fake.find(3))?.index, 1);
  setup.document.dispatch(ROW_DRAG_END, detail(LEFT, 'tile', 'f1'));
  setup.module.stop();
});

test('a release in the middle of the page is left to its source', async () => {
  const setup = setUp();
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  await settle();
  setup.document.dispatch(ROW_DRAG_MOVE, detail(MIDDLE));
  assert.equal(release(setup, MIDDLE), false);
  setup.document.dispatch(ROW_DRAG_END, detail(MIDDLE));
  assert.deepEqual(setup.fake.calls.filter((call) => call !== 'query'), []);
  setup.module.stop();
});

test('a release with no drag in progress is left alone', () => {
  const setup = setUp();
  assert.equal(release(setup, LEFT), false);
  setup.module.stop();
});

test('without the page area no overlay is made and the reason is logged once', async () => {
  const setup = setUp({ container: false });
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  setup.document.dispatch(ROW_DRAG_MOVE, detail(LEFT));
  assert.equal(release(setup, LEFT), false);
  setup.document.dispatch(ROW_DRAG_END, detail(LEFT));
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  setup.document.dispatch(ROW_DRAG_END, detail(SIDEBAR));
  await settle();
  assert.equal(warnings(setup), 1);
  assert.deepEqual(setup.fake.calls, []);
  setup.module.stop();
});

test('stopping removes the listeners and the overlay of a drag in progress', async () => {
  const setup = setUp();
  setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
  await settle();
  assert.equal(setup.container.children.length, 1);
  setup.module.stop();
  setup.frames.flush();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount(), 0);
  setup.module.stop();
});

test('a second drag starts again after the first one ended', async () => {
  const setup = setUp();
  for (let drag = 0; drag < 2; drag += 1) {
    setup.document.dispatch(ROW_DRAG_START, detail(SIDEBAR));
    assert.equal(setup.container.children.length, 1);
    setup.document.dispatch(ROW_DRAG_END, detail(SIDEBAR));
    assert.equal(setup.container.children.length, 0);
  }
  await settle();
  setup.module.stop();
});
