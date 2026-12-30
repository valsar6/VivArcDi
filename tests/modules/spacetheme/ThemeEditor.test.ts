import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import { SpaceColorStore } from '../../../src/shared/look/SpaceColorStore.js';
import { SpacePresets } from '../../../src/modules/spacetheme/SpacePresets.js';
import { ThemeEditor } from '../../../src/modules/spacetheme/ThemeEditor.js';
import { ThemePanel } from '../../../src/modules/spacetheme/ThemePanel.js';
import { asDocument, asElement } from '../../core/dom.js';
import { MemoryStorage, silentLogger } from '../reopen/fakes.js';
import { BLUE, Frames, ThemeDocument } from './fakes.js';
import type { ThemeNode } from './fakes.js';

const ROW = { left: 0, right: 240, top: 100, bottom: 130 } as DOMRect;
const LEFT_BAR = { left: 0, right: 240, top: 0, bottom: 800 } as DOMRect;
const RIGHT_BAR = { left: 760, right: 1000, top: 0, bottom: 800 } as DOMRect;

interface Setup {
  document: ThemeDocument;
  store: SpaceColorStore;
  editor: ThemeEditor;
  frames: Frames;
  previews: SpaceColor[];
  saves: () => number;
  closed: () => number;
  panel: ThemePanel;
  find: (attribute: string, value?: string) => ThemeNode[];
}

function setUp({ stored, bar = LEFT_BAR }: { stored?: SpaceColor; bar?: DOMRect } = {}): Setup {
  const document = new ThemeDocument();
  const store = SpaceColorStore.of(new MemoryStorage(), silentLogger());
  if (stored !== undefined) {
    void store.set('7', stored);
  }
  let saves = 0;
  let closed = 0;
  store.onChange((): void => void (saves += 1));
  const frames = new Frames();
  const previews: SpaceColor[] = [];
  const editor = new ThemeEditor({ workspace: '7', store, look: Palettes.byName('arclight'), preview: (color): void => void previews.push(color), timing: frames.timing });
  const panel = new ThemePanel(asDocument(document), editor, (): void => void (closed += 1));
  panel.open(asElement(document.browser), { row: ROW, bar });
  const find = (attribute: string, value?: string): ThemeNode[] =>
    (document.browser.descendants() as ThemeNode[]).filter((node) => node.hasAttribute(attribute) && (value === undefined || node.getAttribute(attribute) === value));
  const [field] = find('data-vivarcdi-theme-field');
  if (field !== undefined) {
    field.rect = { left: 100, right: 300, top: 100, bottom: 200 };
  }
  return { document, store, editor, frames, previews, saves: () => saves, closed: () => closed, panel, find };
}

const only = (nodes: ThemeNode[]): ThemeNode => {
  assert.equal(nodes.length, 1);
  return nodes[0] as ThemeNode;
};
const send = (target: ThemeNode, type: string, event: Record<string, unknown> = {}): { prevented: boolean; stopped: boolean } => {
  const seen = { prevented: false, stopped: false };
  target.bubble({ type, target, button: 0, pointerId: 1, preventDefault: () => (seen.prevented = true), stopPropagation: () => (seen.stopped = true), ...event } as unknown as Event);
  return seen;
};
const pressEscape = ({ document }: Setup, target: unknown): { prevented: boolean; stopped: boolean } => {
  const seen = { prevented: false, stopped: false };
  document.emit('keydown', { key: 'Escape', target, preventDefault: () => (seen.prevented = true), stopPropagation: () => (seen.stopped = true) });
  return seen;
};
const handlesOf = ({ find }: Setup): ThemeNode[] => find('data-vivarcdi-theme-handle');
const button = ({ find }: Setup, label: string): ThemeNode => only(find('aria-label', label));

test('writes once per frame and stores on release', () => {
  const setup = setUp({ stored: BLUE });
  const field = only(setup.find('data-vivarcdi-theme-field'));
  send(field, 'pointerdown', { clientX: 150, clientY: 125 });
  send(field, 'pointermove', { clientX: 180, clientY: 130 });
  send(field, 'pointermove', { clientX: 200, clientY: 150 });
  assert.equal(setup.previews.length, 0);
  setup.frames.run();
  assert.deepEqual(setup.previews.map(({ handles }) => handles), [[{ x: 0.5, y: 0.5 }]]);
  assert.equal(setup.saves(), 0);
  send(field, 'pointermove', { clientX: 500, clientY: 0 });
  setup.frames.run();
  assert.deepEqual(setup.previews[1]?.handles, [{ x: 1, y: 0 }]);
  send(field, 'pointerup');
  assert.equal(setup.saves(), 1);
  assert.deepEqual(setup.store.get('7')?.handles, [{ x: 1, y: 0 }]);
  send(field, 'pointermove', { clientX: 150, clientY: 125 });
  setup.frames.run();
  assert.equal(setup.previews.length, 2);
});

test('a space has from one to three colors', () => {
  const setup = setUp({ stored: BLUE });
  const [more, fewer] = [button(setup, 'Add a color'), button(setup, 'Remove a color')];
  assert.deepEqual([handlesOf(setup).length, fewer.disabled, more.disabled], [1, true, false]);
  more.click();
  more.click();
  assert.deepEqual([handlesOf(setup).length, fewer.disabled, more.disabled], [3, false, true]);
  assert.equal(new Set(setup.store.get('7')?.handles.map(({ x }) => x)).size, 3);
  setup.editor.add();
  assert.equal(setup.store.get('7')?.handles.length, 3);
  fewer.click();
  fewer.click();
  setup.editor.remove();
  assert.deepEqual(setup.store.get('7')?.handles, BLUE.handles);
  assert.equal(handlesOf(setup).length, 1);
});

test('reset removes the color of the workspace', () => {
  const setup = setUp({ stored: BLUE });
  const reset = button(setup, 'Reset color');
  assert.equal(reset.disabled, false);
  reset.click();
  assert.equal(setup.store.get('7'), undefined);
  assert.equal(reset.disabled, true);
  assert.equal(setup.editor.color.preset, 'arclight');
  assert.equal(handlesOf(setup).length, 3);
  setup.panel.close();
  assert.equal(setup.store.get('7'), undefined);
});

test('the arrow keys move the handle and store when the key is released', () => {
  const setup = setUp({ stored: { ...BLUE, handles: [{ x: 0.5, y: 0.5 }] } });
  const [handle] = handlesOf(setup) as [ThemeNode];
  assert.deepEqual(send(handle, 'keydown', { key: 'ArrowRight', shiftKey: true }), { prevented: true, stopped: true });
  send(handle, 'keydown', { key: 'ArrowUp', shiftKey: false });
  assert.equal(setup.saves(), 0);
  send(handle, 'keyup', { key: 'ArrowUp' });
  assert.equal(setup.saves(), 1);
  assert.deepEqual(setup.store.get('7')?.handles, [{ x: 0.6, y: 0.49 }]);
  assert.equal(handle.getAttribute('aria-valuetext'), 'Hue 216, saturation 51%');
  assert.deepEqual(send(handle, 'keydown', { key: 'Tab' }), { prevented: false, stopped: true });
});

test('Escape closes the panel also when a field outside it has the keyboard', () => {
  const setup = setUp({ stored: BLUE });
  assert.deepEqual(pressEscape(setup, setup.document.list), { prevented: true, stopped: true });
  assert.equal(setup.closed(), 1);
  assert.deepEqual(setup.find('data-vivarcdi-theme-panel'), []);
  assert.deepEqual(pressEscape(setup, setup.document.list), { prevented: false, stopped: false });
});

test('Escape and a press outside close the panel and keep the color', () => {
  for (const leave of ['Escape', 'press'] as const) {
    const setup = setUp({ stored: BLUE });
    const [handle] = handlesOf(setup) as [ThemeNode];
    setup.document.emit('mousedown', { target: handle });
    assert.equal(setup.closed(), 0);
    send(only(setup.find('data-vivarcdi-theme-slider', 'grain')), 'keydown', { key: 'ArrowRight' });
    setup.editor.slide('grain', 35);
    if (leave === 'Escape') {
      pressEscape(setup, handle);
    } else {
      setup.document.emit('mousedown', { target: setup.document.list });
    }
    assert.equal(setup.closed(), 1, leave);
    assert.deepEqual(setup.find('data-vivarcdi-theme-panel'), []);
    assert.deepEqual(setup.store.get('7'), { ...BLUE, grain: 35 });
    setup.document.emit('mousedown', { target: setup.document.list });
    setup.panel.close();
    assert.equal(setup.closed(), 1);
  }
});

test('the sliders show and change the intensity and the grain', () => {
  const setup = setUp({ stored: BLUE });
  const intensity = only(setup.find('data-vivarcdi-theme-slider', 'intensity'));
  assert.equal(intensity.value, '80');
  intensity.value = '35';
  send(intensity, 'input');
  setup.frames.run();
  assert.equal(setup.previews[0]?.intensity, 35);
  assert.equal(setup.saves(), 0);
  send(intensity, 'change');
  assert.equal(setup.store.get('7')?.intensity, 35);
});

test('a workspace with no color starts from the palette in use', () => {
  const setup = setUp();
  assert.deepEqual(setup.editor.color, { v: 1, scheme: 'auto', handles: SpacePresets.handlesOf(Palettes.byName('arclight')), intensity: 100, grain: 0, preset: 'arclight' });
  assert.equal(button(setup, 'Reset color').disabled, true);
  assert.equal(button(setup, 'Arc Light').getAttribute('aria-pressed'), 'true');
  setup.panel.close();
  assert.equal(setup.saves(), 0);
});

test('a palette is kept with the grain and left with every other change', () => {
  const { editor } = setUp();
  editor.slide('grain', 20);
  assert.equal(editor.color.preset, 'arclight');
  editor.slide('intensity', 60);
  assert.equal(editor.color.preset, undefined);
  editor.apply(SpacePresets.pages[2]?.[1] ?? assert.fail());
  assert.equal(editor.color.preset, 'arcpink');
  editor.setScheme('dark');
  assert.deepEqual([editor.color.preset, editor.color.scheme], [undefined, 'dark']);
});

test('the swatches turn page and mark the one in use', () => {
  const setup = setUp({ stored: BLUE });
  button(setup, 'Pink').click();
  assert.equal(button(setup, 'Pink').getAttribute('aria-pressed'), 'true');
  assert.equal(setup.saves(), 1);
  button(setup, 'Previous presets').click();
  assert.equal(button(setup, 'Arc Dark').getAttribute('aria-pressed'), 'false');
  button(setup, 'Next presets').click();
  assert.equal(button(setup, 'Pink').getAttribute('aria-pressed'), 'true');
});

test('the panel opens on the side of the page and has the keyboard', () => {
  const left = setUp();
  const [handle] = handlesOf(left) as [ThemeNode];
  assert.equal(handle.focused, true);
  const panel = only(left.find('data-vivarcdi-theme-panel'));
  assert.deepEqual([panel.properties.get('left'), panel.properties.get('top')], ['240px', '100px']);
  assert.equal(only(setUp({ bar: RIGHT_BAR }).find('data-vivarcdi-theme-panel')).properties.get('right'), '240px');
});
