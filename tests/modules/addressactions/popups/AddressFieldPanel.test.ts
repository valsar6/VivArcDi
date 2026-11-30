import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AddressFieldPanel,
  MIN_PANEL_WIDTH,
  PANEL_ROOM_PROPERTY,
} from '../../../../src/modules/addressactions/popups/AddressFieldPanel.js';
import type { AddressFieldPanelDependencies } from '../../../../src/modules/addressactions/popups/AddressFieldPanel.js';
import type { Side } from '../../../../src/modules/addressactions/popups/PopupPlacement.js';
import { PopupElement } from './fakes.js';

class FieldElement extends PopupElement {
  public writes: Array<[string, string, string]> = [];
  public override style = {
    setProperty: (name: string, value: string, priority = ''): Map<string, string> => {
      this.writes.push([name, value, priority]);
      return this.properties.set(name, value);
    },
    removeProperty: (name: string): boolean => this.properties.delete(name),
  };
}

interface Built {
  field: FieldElement;
  input: FieldElement;
  toolbar: PopupElement;
  dependencies: AddressFieldPanelDependencies;
}

function built({
  restingWidth = 231,
  clientWidth = 1440,
  clientHeight = 825,
  side = 'start',
}: { restingWidth?: number; clientWidth?: number; clientHeight?: number; side?: Side } = {}): Built {
  const field = new FieldElement('div');
  const input = new FieldElement('input');
  const toolbar = new PopupElement('div');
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
      toolbar: { left: 47, top: 54 },
      toolbarHeight: 116,
    },
    side: () => side,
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
    ['width', 'min-width', 'max-width'],
  );
  toolbar.rect = { top: 64, right: 284, bottom: 180, left: 57 };
  panel.place();
  assert.equal(field.properties.get('top'), '144px');
  assert.equal(field.properties.get('left'), '57px');
  const writes = field.writes.length;
  panel.place();
  assert.equal(field.writes.length, writes);
});

test('address edit popup width is the larger of the pill and the minimum', () => {
  const minimum = built({ restingWidth: 231 });
  new AddressFieldPanel(minimum.dependencies).place();
  assert.equal(minimum.field.properties.get('width'), `${MIN_PANEL_WIDTH}px`);
  const wide = built({ restingWidth: 348 });
  new AddressFieldPanel(wide.dependencies).place();
  assert.equal(wide.field.properties.get('width'), '348px');
  const capped = built({ restingWidth: 348, clientWidth: 300 });
  new AddressFieldPanel(capped.dependencies).place();
  assert.equal(capped.field.properties.get('width'), '284px');
  assert.equal(capped.field.properties.get('left'), '8px');
});

test('address edit popup aligns to the end for a sidebar on the right', () => {
  const right = built({ restingWidth: 231, side: 'end' });
  new AddressFieldPanel(right.dependencies).place();
  assert.equal(right.field.properties.get('left'), '38px');
  const edge = built({ restingWidth: 231, side: 'end' });
  edge.toolbar.rect = { top: 54, right: 60, bottom: 170, left: 8 };
  new AddressFieldPanel(edge.dependencies).place();
  assert.equal(edge.field.properties.get('left'), '8px');
});
