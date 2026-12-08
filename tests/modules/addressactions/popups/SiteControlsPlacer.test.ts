import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SiteControlsPlacer } from '../../../../src/modules/addressactions/popups/SiteControlsPlacer.js';
import type { Side } from '../../../../src/modules/addressactions/popups/PopupPlacement.js';
import { handle, PanelDocument, PanelNode } from '../panel/fakes.js';

function placed(top: number, height: number, side: Side = 'start'): { node: PanelNode; placer: SiteControlsPlacer } {
  const node = new PanelNode();
  const anchor = new PanelNode('button');
  anchor.setRect(300, top, 24, 24);
  node.setRect(0, 0, 280, height);
  const placer = new SiteControlsPlacer(handle(node), handle(anchor), new PanelDocument().handle(), () => side);
  placer.place();
  return { node, placer };
}

test('site controls placer writes the position and the height limit of the panel', () => {
  const { node, placer } = placed(40, 400);
  assert.deepEqual(Object.fromEntries(node.properties), {
    '--vivarcdi-popup-top': '68px',
    '--vivarcdi-popup-left': '300px',
    '--vivarcdi-popup-max-height': '784px',
  });
  assert.deepEqual(placer.flags(), { flipped: false, tall: false });
  assert.equal(placed(40, 400, 'end').node.properties.get('--vivarcdi-popup-left'), '44px');
});

test('site controls placer flips above a low button and marks a tall panel', () => {
  const low = placed(700, 300);
  assert.equal(low.node.properties.get('--vivarcdi-popup-top'), '396px');
  assert.deepEqual(low.placer.flags(), { flipped: true, tall: false });
  assert.equal(placed(40, 900).placer.flags().tall, true);
});

test('site controls placer writes only a changed value and releases its properties', () => {
  const { node, placer } = placed(40, 400);
  assert.equal(node.writes.length, 3);
  placer.place();
  assert.equal(node.writes.length, 3);
  node.setRect(0, 0, 280, 760);
  placer.place();
  assert.deepEqual(node.writes.slice(3), [['--vivarcdi-popup-top', '32px', '']]);
  placer.release();
  assert.equal(node.properties.size, 0);
  placer.place();
  assert.equal(node.properties.size, 3);
});
