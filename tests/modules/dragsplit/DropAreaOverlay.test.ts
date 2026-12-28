import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { AREA_MARK, DropAreaOverlay, OVERLAY_MARK, SHARE_PROPERTY } from '../../../src/modules/dragsplit/DropAreaOverlay.js';
import type { Edge } from '../../../src/modules/dragsplit/PageEdges.js';
import { FakeDocument, FakeNode, ManualFrames } from './fakes.js';

const ALL: readonly Edge[] = ['left', 'right', 'top', 'bottom'];
const BOX = { left: 100, top: 50, width: 900, height: 600 };
const MIDDLE = { x: 550, y: 350 };
const LEFT = { x: 120, y: 350 };
const RIGHT = { x: 980, y: 350 };
const TOP = { x: 550, y: 60 };

interface Setup {
  document: FakeDocument;
  view: FakeNode;
  container: FakeNode;
  frames: ManualFrames;
  cancels: number[];
  overlay: DropAreaOverlay;
}

let allowed: readonly Edge[] = ALL;
let pages = 1;

beforeEach(() => {
  allowed = ALL;
  pages = 1;
});

function setUp(): Setup {
  const document = new FakeDocument();
  const view = new FakeNode();
  const container = new FakeNode();
  container.rectangle = { ...BOX };
  const frames = new ManualFrames();
  const cancels: number[] = [];
  const overlay = new DropAreaOverlay({
    document: document as unknown as Document,
    view: view as unknown as EventTarget,
    container: container as unknown as HTMLElement,
    onCancel: (): number => cancels.push(1),
    timing: frames.timing,
  });
  return { document, view, container, frames, cancels, overlay };
}

function begin(setup: Setup): void {
  setup.overlay.start();
  setup.overlay.arm(allowed, pages);
}

const overlayNode = (setup: Setup): FakeNode => setup.container.children[0] as FakeNode;
const areaNode = (setup: Setup): FakeNode => overlayNode(setup).children[0] as FakeNode;
const listeners = (setup: Setup): number =>
  setup.document.listenerCount() + setup.view.listenerCount() + overlayNode(setup).listenerCount();

test('nothing lies over the page without a drag', () => {
  const setup = setUp();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount() + setup.view.listenerCount(), 0);
  begin(setup);
  assert.equal(setup.container.children.length, 1);
  setup.overlay.end();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount() + setup.view.listenerCount(), 0);
  assert.equal(setup.frames.queue.length, 0);
});

test('the overlay covers the page area and keeps one hidden area', () => {
  const setup = setUp();
  begin(setup);
  const node = overlayNode(setup);
  assert.ok(node.attributes.has(OVERLAY_MARK));
  assert.equal(node.children.length, 1);
  assert.ok(areaNode(setup).attributes.has(AREA_MARK));
  assert.ok(areaNode(setup).attributes.has('hidden'));
  assert.deepEqual(
    ['left', 'top', 'width', 'height'].map((name) => node.properties.get(name)),
    ['100px', '50px', '900px', '600px'],
  );
  setup.overlay.end();
});

test('the area shows the edge next to the pointer on the next frame', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  assert.ok(areaNode(setup).attributes.has('hidden'));
  setup.frames.flush();
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'left');
  assert.equal(areaNode(setup).attributes.has('hidden'), false);
  setup.overlay.move(MIDDLE);
  setup.frames.flush();
  assert.ok(areaNode(setup).attributes.has('hidden'));
  assert.equal(areaNode(setup).attributes.has('data-edge'), false);
  setup.overlay.end();
});

test('many moves in one frame make one redraw', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  setup.overlay.move(TOP);
  setup.overlay.move(RIGHT);
  assert.equal(setup.frames.queue.length, 1);
  setup.frames.flush();
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'right');
  setup.overlay.end();
});

test('nothing is written while the pointer stays on one edge', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  setup.frames.flush();
  const writes = areaNode(setup).attributeWrites;
  const properties = overlayNode(setup).properties.size;
  setup.overlay.move({ x: 125, y: 300 });
  setup.frames.flush();
  setup.overlay.move({ x: 130, y: 320 });
  setup.frames.flush();
  assert.equal(areaNode(setup).attributeWrites, writes);
  assert.equal(overlayNode(setup).properties.size, properties);
  setup.overlay.end();
});

test('the rectangle is written again only when the container changes', () => {
  const setup = setUp();
  begin(setup);
  const node = overlayNode(setup);
  const writes: string[] = [];
  node.style.setProperty = (name: string, value: string): Map<string, string> => {
    writes.push(name);
    return node.properties.set(name, value);
  };
  setup.overlay.move(LEFT);
  setup.frames.flush();
  assert.deepEqual(writes, []);
  setup.container.rectangle = { left: 100, top: 50, width: 800, height: 600 };
  setup.overlay.move(MIDDLE);
  setup.frames.flush();
  assert.deepEqual(writes, ['left', 'top', 'width', 'height']);
  assert.equal(node.properties.get('width'), '800px');
  setup.overlay.end();
});

test('the share of the area follows the pages on screen', () => {
  const shares = [1, 2, 3].map((count) => {
    pages = count;
    const setup = setUp();
    begin(setup);
    const share = overlayNode(setup).properties.get(SHARE_PROPERTY);
    setup.overlay.end();
    return share;
  });
  assert.deepEqual(shares, [String(1 / 2), String(1 / 3), String(1 / 4)]);
});

test('the share is written once per drag', () => {
  const setup = setUp();
  begin(setup);
  const node = overlayNode(setup);
  let writes = 0;
  const write = node.style.setProperty;
  node.style.setProperty = (name: string, value: string): Map<string, string> => {
    writes += name === SHARE_PROPERTY ? 1 : 0;
    return write(name, value);
  };
  setup.overlay.move(LEFT);
  setup.frames.flush();
  setup.overlay.move(TOP);
  setup.frames.flush();
  assert.equal(writes, 0);
  setup.overlay.end();
});

test('a corner of a row split takes the side edge although the top is closer', () => {
  allowed = ['left', 'right'];
  const setup = setUp();
  begin(setup);
  setup.overlay.move({ x: 250, y: 55 });
  assert.equal(setup.overlay.edge(), 'left');
  setup.overlay.move(TOP);
  assert.equal(setup.overlay.edge(), null);
  setup.overlay.end();
});

test('the edge for a release that comes before the next frame is the latest one', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  setup.frames.flush();
  setup.overlay.move(RIGHT);
  assert.equal(setup.frames.queue.length, 1);
  assert.equal(setup.overlay.edge(), 'right');
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'right');
  setup.frames.flush();
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'right');
  setup.overlay.end();
});

test('there is no edge before the pointer moves or after the end', () => {
  const setup = setUp();
  assert.equal(setup.overlay.edge(), null);
  begin(setup);
  assert.equal(setup.overlay.edge(), null);
  setup.overlay.move(LEFT);
  setup.overlay.end();
  assert.equal(setup.overlay.edge(), null);
  assert.equal(setup.overlay.cancelled, false);
});

function assertCancelled(setup: Setup): void {
  assert.equal(setup.cancels.length, 1);
  assert.equal(setup.overlay.cancelled, true);
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount() + setup.view.listenerCount(), 0);
  begin(setup);
  setup.overlay.move(LEFT);
  setup.frames.flush();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.overlay.edge(), null);
  assert.equal(setup.frames.queue.length, 0);
}

test('escape cancels the drag and nothing is drawn after it', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  setup.document.dispatch('keydown', { key: 'a' });
  assert.equal(setup.cancels.length, 0);
  setup.document.dispatch('keydown', { key: 'Escape' });
  assertCancelled(setup);
});

test('the escape listener is on the capture phase', () => {
  const setup = setUp();
  const phases: unknown[] = [];
  const add = setup.document.addEventListener.bind(setup.document);
  setup.document.addEventListener = (type: string, listener: (event: Event) => void, capture?: unknown): void => {
    phases.push([type, capture]);
    add(type, listener);
  };
  begin(setup);
  assert.deepEqual(phases, [['keydown', true]]);
  setup.overlay.end();
});

test('the overlay takes the focus from the page, so escape reaches the window, and gives it back', () => {
  for (const finish of [
    (setup: Setup): void => setup.document.dispatch('keydown', { key: 'Escape' }),
    (setup: Setup): void => setup.overlay.end(),
  ]) {
    const setup = setUp();
    const page = setup.document.createElement();
    page.focus();
    begin(setup);
    assert.equal(setup.document.activeElement, overlayNode(setup));
    finish(setup);
    assert.equal(setup.document.activeElement, page);
  }
});

test('the end leaves the focus to an element that took it during the drag', () => {
  const setup = setUp();
  setup.document.createElement().focus();
  begin(setup);
  const other = setup.document.createElement();
  other.focus();
  setup.overlay.end();
  assert.equal(setup.document.activeElement, other);
});

test('blur of the window cancels the drag', () => {
  const setup = setUp();
  begin(setup);
  setup.view.dispatch('blur');
  assertCancelled(setup);
});

test('a move without a pressed button cancels the drag', () => {
  const setup = setUp();
  begin(setup);
  const node = overlayNode(setup);
  node.dispatch('mousemove', { buttons: 1, clientX: 120, clientY: 350 });
  setup.frames.flush();
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'left');
  node.dispatch('mousemove', { buttons: 0, clientX: 120, clientY: 350 });
  assertCancelled(setup);
});

test('a cancel is reported once', () => {
  const setup = setUp();
  begin(setup);
  setup.document.dispatch('keydown', { key: 'Escape' });
  setup.view.dispatch('blur');
  setup.overlay.end();
  assert.equal(setup.cancels.length, 1);
});

test('the end removes every listener and waiting frame', () => {
  const setup = setUp();
  begin(setup);
  setup.overlay.move(LEFT);
  assert.ok(listeners(setup) > 0);
  const node = overlayNode(setup);
  setup.overlay.end();
  setup.frames.flush();
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.document.listenerCount() + setup.view.listenerCount() + node.listenerCount(), 0);
  setup.overlay.end();
  assert.equal(setup.cancels.length, 0);
});

test('the overlay draws no area until it is armed, then shows the edge under the pointer', () => {
  const setup = setUp();
  setup.overlay.start();
  setup.overlay.move(LEFT);
  setup.frames.flush();
  assert.equal(setup.overlay.edge(), null);
  assert.ok(areaNode(setup).attributes.has('hidden'));
  setup.overlay.arm(ALL, 1);
  setup.frames.flush();
  assert.equal(areaNode(setup).attributes.get('data-edge'), 'left');
  assert.equal(overlayNode(setup).properties.get(SHARE_PROPERTY), String(1 / 2));
  setup.overlay.end();
});

test('arming after the end or a cancel draws nothing', () => {
  const setup = setUp();
  setup.overlay.start();
  setup.overlay.end();
  setup.overlay.arm(ALL, 1);
  assert.equal(setup.container.children.length, 0);
  assert.equal(setup.frames.queue.length, 0);
});
