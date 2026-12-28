import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { DragSession } from '../../../src/modules/dragsplit/DragSession.js';
import { DropAreaOverlay } from '../../../src/modules/dragsplit/DropAreaOverlay.js';
import type { SavedPage } from '../../../src/modules/dragsplit/SavedPageTab.js';
import type { SplitSnapshot } from '../../../src/modules/dragsplit/SplitState.js';
import { dropStack, FakeDocument, FakeNode, ManualFrames, tab, tilingOf } from './fakes.js';
import type { DropStack, TabInit } from './fakes.js';

const PAGE: SavedPage = { kind: 'link', id: 'b1' };
const BOX = { left: 100, top: 50, width: 900, height: 600 };
const MIDDLE = { x: 550, y: 350 };
const LEFT = { x: 120, y: 350 };
const RIGHT = { x: 980, y: 350 };
const TOP = { x: 550, y: 60 };
const SIDEBAR = { x: 20, y: 350 };

interface Setup {
  stack: DropStack;
  document: FakeDocument;
  view: FakeNode;
  container: FakeNode;
  frames: ManualFrames;
  session: DragSession;
  release: () => boolean;
  openRead: () => void;
}

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const inGroup = (id: string, index: number, layout: 'row' | 'column' = 'row'): Pick<TabInit, 'tiling'> => ({ tiling: { id, index, layout } });
const dragged = (): chrome.tabs.Tab => tab(9, { bookmarkId: 'b1' });
const row = (count: number): chrome.tabs.Tab[] =>
  Array.from({ length: count }, (_, index) => tab(index + 1, { active: index === 0, ...inGroup('g', index) }));

function setUp(tabs: chrome.tabs.Tab[], options: { windowData?: string; read?: () => Promise<SplitSnapshot> } = {}): Setup {
  const stack = dropStack(tabs, options.windowData);
  const document = new FakeDocument();
  const view = new FakeNode();
  const container = new FakeNode();
  container.rectangle = { ...BOX };
  const frames = new ManualFrames();
  let session: DragSession | null = null;
  const overlay = new DropAreaOverlay({
    document: document as unknown as Document,
    view: view as unknown as EventTarget,
    container: container as unknown as HTMLElement,
    onCancel: (): void => session?.end(),
    timing: frames.timing,
  });
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const state = options.read === undefined ? { read: (page: SavedPage): Promise<SplitSnapshot> => gate.then(() => stack.state.read(page)) } : { read: options.read };
  session = new DragSession(PAGE, { overlay, state, drop: stack.drop, logger: new Logger('test', stack.sink) });
  const release = (): boolean => {
    let prevented = false;
    session?.release({ preventDefault: (): void => void (prevented = true) } as unknown as Event);
    return prevented;
  };
  return { stack, document, view, container, frames, session, release, openRead: open };
}

async function started(tabs: chrome.tabs.Tab[], options: Parameters<typeof setUp>[1] = {}): Promise<Setup> {
  const setup = setUp(tabs, options);
  setup.session.start(SIDEBAR);
  setup.openRead();
  await settle();
  return setup;
}

const overlayNode = (setup: Setup): FakeNode => setup.container.children[0] as FakeNode;
const areaEdge = (setup: Setup): string | undefined => overlayNode(setup).children[0]?.attributes.get('data-edge');
const writes = (setup: Setup): string[] => setup.stack.fake.calls.filter((call) => call !== 'query');
const leftNothing = (setup: Setup): void => {
  setup.frames.flush();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount() + setup.view.listenerCount(), 0);
};

test('a drag that ends elsewhere changes no tab', async () => {
  const setup = await started([tab(1, { active: true }), dragged()]);
  setup.session.move(SIDEBAR);
  assert.equal(setup.release(), false);
  setup.session.move(MIDDLE);
  assert.equal(setup.release(), false);
  setup.session.end();
  await settle();
  assert.deepEqual(writes(setup), []);
  assert.deepEqual(setup.stack.notices, []);
  leftNothing(setup);
});

test('a split of four pages takes no more', async () => {
  const setup = await started([...row(4), dragged()]);
  setup.session.move(LEFT);
  setup.frames.flush();
  assert.equal(areaEdge(setup), undefined);
  assert.equal(setup.release(), false);
  setup.session.move(RIGHT);
  assert.equal(setup.release(), false);
  await settle();
  assert.deepEqual(writes(setup), []);
  setup.session.end();
  leftNothing(setup);
});

test('a release on a shown edge is claimed and drops the page there', async () => {
  const setup = await started([tab(1, { active: true }), dragged()]);
  setup.session.move(LEFT);
  setup.frames.flush();
  assert.equal(areaEdge(setup), 'left');
  assert.equal(setup.release(), true);
  await settle();
  assert.equal(tilingOf(setup.stack.fake.find(9))?.index, 0);
  assert.equal(tilingOf(setup.stack.fake.find(1))?.index, 1);
  setup.session.end();
  leftNothing(setup);
});

test('a row split of two or three takes the side edges only', async () => {
  const setup = await started([...row(2), dragged()]);
  setup.session.move(TOP);
  assert.equal(setup.release(), false);
  setup.session.move(RIGHT);
  assert.equal(setup.release(), true);
  await settle();
  assert.equal(tilingOf(setup.stack.fake.find(9))?.index, 2);
  setup.session.end();
});

test('a mixed split gets no drop area', async () => {
  const mixed = JSON.stringify({ tiles: { g: { direction: 'row', first: 0, second: { direction: 'column', first: 1, second: 2 } } } });
  const setup = await started([...row(3), dragged()], { windowData: mixed });
  setup.session.move(LEFT);
  assert.equal(setup.release(), false);
  await settle();
  assert.deepEqual(writes(setup), []);
  setup.session.end();
});

test('a page that is already in the split on screen gets no drop area', async () => {
  const members = [tab(1, { active: true, ...inGroup('g', 0) }), tab(9, { bookmarkId: 'b1', ...inGroup('g', 1) })];
  const setup = await started(members);
  setup.session.move(RIGHT);
  assert.equal(setup.release(), false);
  await settle();
  assert.deepEqual(writes(setup), []);
  setup.session.end();
});

test('the page on screen gets no drop area when it is the dragged one', async () => {
  const setup = await started([tab(9, { active: true, bookmarkId: 'b1' })]);
  setup.session.move(LEFT);
  assert.equal(setup.release(), false);
  setup.session.end();
});

test('a pointer that reaches the page before the tabs are read gets the area when they are', async () => {
  const setup = setUp([tab(1, { active: true }), dragged()]);
  setup.session.start(SIDEBAR);
  assert.equal(setup.container.children.length, 1);
  setup.session.move(LEFT);
  setup.frames.flush();
  assert.equal(areaEdge(setup), undefined);
  assert.equal(setup.release(), false);
  setup.openRead();
  await settle();
  setup.frames.flush();
  assert.equal(areaEdge(setup), 'left');
  assert.equal(setup.release(), true);
  await settle();
  setup.session.end();
});

test('a drag that ends before the tabs are read leaves nothing behind', async () => {
  const setup = setUp([tab(1, { active: true }), dragged()]);
  setup.session.start(SIDEBAR);
  setup.session.move(LEFT);
  setup.session.end();
  setup.openRead();
  await settle();
  leftNothing(setup);
  assert.deepEqual(writes(setup), []);
});

test('escape cancels the split for the rest of the drag', async () => {
  const setup = await started([tab(1, { active: true }), dragged()]);
  setup.session.move(LEFT);
  setup.document.dispatch('keydown', { key: 'Escape' });
  setup.session.move(LEFT);
  assert.equal(setup.release(), false);
  await settle();
  assert.deepEqual(writes(setup), []);
  leftNothing(setup);
});

test('a blur of the window and a lost mouseup cancel the split', async () => {
  const blurred = await started([tab(1, { active: true }), dragged()]);
  blurred.view.dispatch('blur');
  assert.equal(blurred.release(), false);
  leftNothing(blurred);
  const lost = await started([tab(1, { active: true }), dragged()]);
  overlayNode(lost).dispatch('mousemove', { buttons: 0, clientX: LEFT.x, clientY: LEFT.y });
  assert.equal(lost.release(), false);
  assert.deepEqual(writes(lost), []);
  leftNothing(lost);
});

test('a failing read is logged and leaves the drag without an area', async () => {
  const setup = await started([tab(1, { active: true })], { read: () => Promise.reject(new Error('no tabs')) });
  setup.session.move(LEFT);
  setup.frames.flush();
  assert.equal(setup.release(), false);
  assert.equal(setup.stack.sink.lines.filter((line) => line[0] === 'warn').length, 1);
  setup.session.end();
  leftNothing(setup);
});
