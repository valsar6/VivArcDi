import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AddressFieldPanel,
  MIN_PANEL_WIDTH,
  PANEL_ROOM_PROPERTY,
} from '../../../../src/modules/addressactions/popups/AddressFieldPanel.js';
import type { AddressFieldPanelDependencies } from '../../../../src/modules/addressactions/popups/AddressFieldPanel.js';
import type { Side } from '../../../../src/modules/addressactions/popups/PopupPlacement.js';
import { FakeFrames, FakeWatch } from '../fakes.js';
import { PopupElement } from './fakes.js';

class FieldElement extends PopupElement {
  public writes: Array<[string, string, string]> = [];
  public priorities = new Map<string, string>();
  public deriveRect = false;
  public narrowRightBar = false;
  public override style = {
    setProperty: (name: string, value: string, priority = ''): Map<string, string> => {
      this.writes.push([name, value, priority]);
      this.priorities.set(name, priority);
      return this.properties.set(name, value);
    },
    removeProperty: (name: string): boolean => {
      this.priorities.delete(name);
      return this.properties.delete(name);
    },
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    getPropertyPriority: (name: string): string => this.priorities.get(name) ?? '',
  };

  public override getBoundingClientRect(): typeof this.rect {
    if (!this.deriveRect) {
      return this.rect;
    }
    const width = this.#pixels('width', 231);
    const left = this.#pixels('left', 47) + this.#vivaldiShift(width);
    const top = this.#pixels('top', 134);
    return { left, top, right: left + width, bottom: top + 30 };
  }

  #vivaldiShift(width: number): number {
    const held = (name: string, value: string): boolean =>
      this.properties.get(name) === value && this.priorities.get(name) === 'important';
    const shift = this.narrowRightBar && !held('transform', 'none') ? -width : 0;
    return this.narrowRightBar && !held('right', 'auto') ? shift + width / 2 : shift;
  }

  #pixels(name: string, fallback: number): number {
    const value = Number.parseFloat(this.properties.get(name) ?? '');
    return Number.isFinite(value) ? value : fallback;
  }
}

interface Built {
  field: FieldElement;
  input: FieldElement;
  toolbar: FieldElement;
  dependencies: AddressFieldPanelDependencies;
}

function built({
  restingWidth = 231,
  clientWidth = 1440,
  clientHeight = 825,
  side = 'start',
}: { restingWidth?: number; clientWidth?: number; clientHeight?: number; side?: Side } = {}): Built {
  const field = new FieldElement('div');
  field.deriveRect = true;
  const input = new FieldElement('input');
  const toolbar = new FieldElement('div');
  toolbar.rect = { top: 54, right: 284, bottom: 170, left: 47 };
  const dependencies: AddressFieldPanelDependencies = {
    document: { documentElement: { clientWidth, clientHeight } } as unknown as Document,
    elements: () => ({
      field: field as unknown as HTMLElement,
      input: input as unknown as HTMLInputElement,
      toolbar: toolbar as unknown as HTMLElement,
    }),
    resting: {
      field: { left: 47, top: 134, width: restingWidth, height: 30 },
      toolbar: { left: 47, top: 54, width: 237 },
      toolbarHeight: 116,
    },
    side: () => side,
    timing: { schedule: (): number => 0, cancel: (): void => undefined },
    watchAttributes: () => (): void => undefined,
  };
  return { field, input, toolbar, dependencies };
}

test('address edit popup opens over the pill without moving the layout', () => {
  const { field, input, toolbar, dependencies } = built();
  const panel = new AddressFieldPanel(dependencies);
  panel.place();
  assert.equal(field.properties.get('position'), 'fixed');
  assert.equal(field.properties.get('top'), '134px');
  assert.equal(field.properties.get('left'), '47px');
  assert.equal(field.properties.get('overflow'), 'visible');
  assert.equal(field.properties.get('z-index'), '99999');
  assert.equal(field.properties.get(PANEL_ROOM_PROPERTY), '683px');
  assert.equal(input.properties.get('width'), '100%');
  assert.equal(input.properties.get('min-width'), '0');
  assert.deepEqual(
    field.writes.filter(([, , priority]) => priority === 'important').map(([name]) => name),
    ['right', 'width', 'min-width', 'max-width', 'transform', 'margin'],
  );
  toolbar.rect = { top: 64, right: 284, bottom: 180, left: 57 };
  panel.place();
  assert.equal(field.properties.get('top'), '144px');
  assert.equal(field.properties.get('left'), '57px');
  const writes = field.writes.length;
  panel.place();
  assert.equal(field.writes.length, writes);
});

test('address edit popup keeps clear of the navigation row', () => {
  const { field, dependencies } = built();
  const navigation = new PopupElement('div');
  navigation.rect = { left: 7, top: 104.5, right: 355, bottom: 141.5 };
  dependencies.navigation = (): HTMLElement => navigation as unknown as HTMLElement;
  new AddressFieldPanel(dependencies).place();
  assert.equal(field.properties.get('top'), '145.5px');
  const clear = built();
  const clearNavigation = new PopupElement('div');
  clearNavigation.rect = { left: 7, top: 60, right: 355, bottom: 120 };
  clear.dependencies.navigation = (): HTMLElement => clearNavigation as unknown as HTMLElement;
  new AddressFieldPanel(clear.dependencies).place();
  assert.equal(clear.field.properties.get('top'), '134px');
});

test('address edit popup width is the larger of the pill and the minimum', () => {
  const minimum = built({ restingWidth: 231 });
  new AddressFieldPanel(minimum.dependencies).place();
  assert.equal(minimum.field.properties.get('width'), `${MIN_PANEL_WIDTH}px`);
  assert.equal(minimum.field.properties.get('width'), '560px');
  const wide = built({ restingWidth: 648 });
  new AddressFieldPanel(wide.dependencies).place();
  assert.equal(wide.field.properties.get('width'), '648px');
  const capped = built({ restingWidth: 348, clientWidth: 300 });
  new AddressFieldPanel(capped.dependencies).place();
  assert.equal(capped.field.properties.get('width'), '284px');
  assert.equal(capped.field.properties.get('left'), '8px');
});

test('address edit popup aligns to the end for a sidebar on the right', () => {
  const right = built({ restingWidth: 231, side: 'end' });
  right.toolbar.rect = { top: 54, right: 1437, bottom: 170, left: 1200 };
  new AddressFieldPanel(right.dependencies).place();
  assert.equal(right.field.properties.get('left'), '871px');
  const edge = built({ restingWidth: 231, side: 'end' });
  edge.toolbar.rect = { top: 54, right: 60, bottom: 170, left: 8 };
  new AddressFieldPanel(edge.dependencies).place();
  assert.equal(edge.field.properties.get('left'), '8px');
});

test("address edit popup places the field over vivaldi's narrow right bar shift", () => {
  const { field, toolbar, dependencies } = built({ restingWidth: 344, side: 'end' });
  toolbar.rect = { top: 54, right: 1437, bottom: 170, left: 1087 };
  field.narrowRightBar = true;
  field.style.setProperty('margin', '3px');
  const panel = new AddressFieldPanel(dependencies);
  panel.place();
  assert.equal(field.properties.get('left'), '871px');
  assert.deepEqual(field.getBoundingClientRect(), { left: 871, top: 134, right: 1431, bottom: 164 });
  assert.equal(field.properties.get('margin'), '0');
  assert.equal(field.priorities.get('margin'), 'important');
  panel.release();
  assert.deepEqual([...field.properties.entries()], [['margin', '3px']]);
  assert.equal(field.priorities.get('margin'), '');
});

test('address edit popup grows upward when the room above the pill is larger', () => {
  const { field, toolbar, dependencies } = built();
  const panel = new AddressFieldPanel(dependencies);
  panel.place();
  assert.deepEqual(panel.flags(), { flipped: false, tall: false });
  assert.equal(field.properties.get('bottom'), 'auto');
  toolbar.rect = { top: 700, right: 284, bottom: 816, left: 47 };
  panel.place();
  assert.deepEqual(panel.flags(), { flipped: true, tall: false });
  assert.equal(field.properties.get('top'), 'auto');
  assert.equal(field.properties.get('bottom'), '15px');
  assert.equal(field.properties.get(PANEL_ROOM_PROPERTY), '802px');
  panel.release();
  assert.deepEqual([...field.properties.keys()], []);
});

test('address edit popup growing upward keeps the bottom of the pill beside the navigation row', () => {
  const { field, toolbar, dependencies } = built();
  toolbar.rect = { top: 700, right: 284, bottom: 816, left: 47 };
  const navigation = new PopupElement('div');
  navigation.rect = { left: 7, top: 780, right: 40, bottom: 810 };
  dependencies.navigation = (): HTMLElement => navigation as unknown as HTMLElement;
  new AddressFieldPanel(dependencies).place();
  assert.equal(field.properties.get('bottom'), '15px');
});

test('address edit popup freezes the toolbar height and restores it', () => {
  const { field, input, toolbar, dependencies } = built();
  const frames = new FakeFrames();
  const watch = new FakeWatch();
  field.style.setProperty('top', '1px', 'important');
  input.style.setProperty('width', '50px');
  const panel = new AddressFieldPanel({ ...dependencies, timing: frames.timing, watchAttributes: watch.watch });
  panel.place();
  assert.equal(toolbar.properties.get('min-height'), '116px');
  assert.equal(toolbar.priorities.get('min-height'), 'important');
  assert.equal(toolbar.properties.get('width'), '237px');
  assert.equal(toolbar.properties.get('min-width'), '237px');
  assert.equal(toolbar.properties.get('max-width'), '237px');
  toolbar.style.setProperty('min-height', '90px', 'important');
  watch.change();
  assert.equal(frames.pending, 1);
  assert.equal(toolbar.properties.get('min-height'), '90px');
  frames.flush();
  assert.equal(toolbar.properties.get('min-height'), '116px');
  panel.release();
  assert.equal(field.properties.get('top'), '1px');
  assert.equal(field.priorities.get('top'), 'important');
  assert.equal(field.properties.has('position'), false);
  assert.equal(input.properties.get('width'), '50px');
  assert.equal(input.priorities.get('width'), '');
  assert.equal(toolbar.properties.has('min-height'), false);
  assert.equal(watch.active, 0);
  assert.equal(frames.pending, 0);
});
