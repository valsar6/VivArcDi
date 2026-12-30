import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TabDragRelease } from '../../../src/shared/dragdrop/TabDragRelease.js';
import { TAB_ENTRIES_TYPE } from '../../../src/shared/dragdrop/TabEntries.js';
import { DomDocument, asDocument } from '../../core/dom.js';

const WRAPPER = '.wrapper';

const rowOf = (tabId: number): unknown => {
  const wrapper = { dataset: { id: `tab-${tabId}` }, closest: (): unknown => wrapper, querySelector: (): null => null };
  return { closest: (): unknown => wrapper, querySelector: (): unknown => wrapper };
};

function setup(view: EventTarget | null = null): { dom: DomDocument; log: string[]; release: TabDragRelease<string> } {
  const dom = new DomDocument();
  dom.defaultView = view as DomDocument['defaultView'];
  const log: string[] = [];
  const release = new TabDragRelease<string>({
    document: asDocument(dom),
    wrapperSelector: WRAPPER,
    place: {
      at: (x): string | null => (x < 100 ? 'here' : null),
      mark: (target): void => void log.push(`mark ${target}`),
      clear: (): void => void log.push('clear'),
      release: (tabId, target): void => void log.push(`release ${tabId} ${target}`),
    },
  });
  release.start();
  return { dom, log, release };
}

const press = (dom: DomDocument, tabId: number): void => dom.emit('mousedown', { button: 0, buttons: 1, clientX: 500, clientY: 500, target: rowOf(tabId) });
const html5 = (dom: DomDocument, type: string, x: number): void => dom.emit(type, { clientX: x, clientY: 0, dataTransfer: { types: [TAB_ENTRIES_TYPE] }, preventDefault: (): void => undefined });

test('releases a tab dropped with the mouse over a target', () => {
  const { dom, log } = setup();
  press(dom, 3);
  dom.emit('mousemove', { buttons: 1, clientX: 50, clientY: 0 });
  dom.emit('mouseup', { buttons: 0, clientX: 50, clientY: 0 });
  assert.deepEqual(log, ['mark here', 'release 3 here', 'clear']);
});

test('releases a tab dropped with html5 once for each press', () => {
  const { dom, log } = setup();
  press(dom, 3);
  html5(dom, 'drop', 50);
  html5(dom, 'drop', 50);
  press(dom, 4);
  html5(dom, 'drop', 50);
  assert.deepEqual(log.filter((entry) => entry.startsWith('release')), ['release 3 here', 'release 4 here']);
});

test('keeps the gap when the html5 drag crosses the grid', () => {
  const { dom, log } = setup();
  html5(dom, 'dragover', 50);
  dom.emit('dragleave', { relatedTarget: {} });
  assert.deepEqual(log, ['mark here']);
  dom.emit('dragleave', { relatedTarget: null });
  assert.deepEqual(log, ['mark here', 'clear']);
});

test('does not release a drop outside every target', () => {
  const { dom, log } = setup();
  press(dom, 3);
  html5(dom, 'dragover', 300);
  html5(dom, 'drop', 300);
  assert.deepEqual(log, ['clear', 'clear']);
});

function dropOf(ids: number[], x: number): { event: Record<string, unknown>; calls: string[] } {
  const calls: string[] = [];
  const event = {
    clientX: x,
    clientY: 0,
    dataTransfer: { types: [TAB_ENTRIES_TYPE], getData: (): string => JSON.stringify({ ids }) },
    preventDefault: (): void => void calls.push('prevent'),
    stopPropagation: (): void => void calls.push('stop'),
  };
  return { event, calls };
}

function vivaldiWindow(): { view: EventTarget; heard: Event[] } {
  const view = new EventTarget();
  const heard: Event[] = [];
  view.addEventListener('drop', (event) => heard.push(event));
  return { view, heard };
}

test('tells Vivaldi that a taken drop was handled', () => {
  const { view, heard } = vivaldiWindow();
  const { dom, log } = setup(view);
  const { event, calls } = dropOf([3, 5], 50);
  press(dom, 3);
  dom.emit('drop', event);
  assert.deepEqual(calls, ['prevent', 'stop']);
  assert.equal(heard.length, 1);
  assert.equal('dataTransfer' in (heard[0] as Event), false);
  assert.ok(log.includes('release 3 here'));
});

test('leaves a drop outside the targets to Vivaldi', () => {
  const { view, heard } = vivaldiWindow();
  const { dom } = setup(view);
  const { event, calls } = dropOf([3], 300);
  press(dom, 3);
  dom.emit('drop', event);
  assert.deepEqual(calls, []);
  assert.deepEqual(heard, []);
});

test('leaves the drop of a tab of another window to Vivaldi', () => {
  const { view, heard } = vivaldiWindow();
  const { dom } = setup(view);
  const { event, calls } = dropOf([9], 50);
  press(dom, 3);
  dom.emit('drop', event);
  assert.deepEqual(calls, ['prevent']);
  assert.deepEqual(heard, []);
});

test('removes the marks and stops listening on stop', () => {
  const { dom, log, release } = setup();
  release.stop();
  assert.deepEqual(log, ['clear']);
  assert.equal([...dom.listeners.values()].flat().length, 0);
});

test('leaves the marks of a drag that carries no tab', () => {
  const { dom, log } = setup();
  dom.emit('dragover', { clientX: 50, clientY: 0, dataTransfer: { types: ['text/plain'] }, preventDefault: (): void => undefined });
  dom.emit('dragover', { clientX: 300, clientY: 0, dataTransfer: { types: ['text/plain'] }, preventDefault: (): void => undefined });
  assert.deepEqual(log, []);
});

test('feeds the drag hooks from the mouse and from the html5 drag', () => {
  const dom = new DomDocument();
  const seen: string[] = [];
  const release = new TabDragRelease<string>({
    document: asDocument(dom),
    wrapperSelector: WRAPPER,
    place: { at: (): null => null, mark: (): void => undefined, clear: (): void => undefined, release: (): void => undefined },
    onDrag: (tabId, x, y): void => void seen.push(`drag ${tabId} ${x},${y}`),
    onEnd: (): void => void seen.push('end'),
  });
  release.start();
  press(dom, 3);
  dom.emit('mousemove', { buttons: 1, clientX: 50, clientY: 20 });
  html5(dom, 'dragover', 60);
  html5(dom, 'dragend', 60);
  assert.deepEqual(seen, ['drag 3 50,20', 'drag 3 60,0', 'end']);
});

test('ends the drag hooks when the mouse is released', () => {
  const dom = new DomDocument();
  const seen: string[] = [];
  new TabDragRelease<string>({
    document: asDocument(dom),
    wrapperSelector: WRAPPER,
    place: { at: (): null => null, mark: (): void => undefined, clear: (): void => undefined, release: (): void => undefined },
    onEnd: (): void => void seen.push('end'),
  }).start();
  press(dom, 3);
  dom.emit('mousemove', { buttons: 1, clientX: 50, clientY: 20 });
  dom.emit('mouseup', { buttons: 0, clientX: 50, clientY: 20 });
  assert.deepEqual(seen, ['end']);
});
