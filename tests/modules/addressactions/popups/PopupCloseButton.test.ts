import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POPUP_CLOSE_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupCloseButton.js';
import { POPUP_STATE_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { PopupScene } from './fakes.js';
import type { PopupElement } from './fakes.js';

function buttonOf(scene: PopupScene): PopupElement {
  const found = (scene.document.body.children as PopupElement[]).find((child) => child.hasAttribute(POPUP_CLOSE_ATTRIBUTE));
  assert.ok(found, 'the close button is in the document body');
  return found;
}

test('popup close button closes its window and is reachable by keyboard', () => {
  const scene = new PopupScene();
  const window = scene.window();
  window.open(scene.anchorHandle());
  const node = scene.show();
  const button = buttonOf(scene);
  assert.equal(button.tagName, 'button');
  assert.equal(button.getAttribute('type'), 'button');
  assert.ok((button.getAttribute('aria-label') ?? '').length > 0);
  assert.notEqual(button.getAttribute('tabindex'), '-1');
  assert.equal(button.parent, scene.document.body);
  assert.equal(node.children.includes(button), false);
  assert.equal(button.properties.get('top'), '104px');
  assert.equal(button.properties.get('left'), '272px');
  assert.equal(button.getAttribute(POPUP_STATE_ATTRIBUTE), 'entering');
  scene.frames.flush();
  assert.equal(button.getAttribute(POPUP_STATE_ATTRIBUTE), 'open');

  node.rect = { top: 50, right: 400, bottom: 90, left: 150 };
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  assert.equal(button.properties.get('top'), '54px');
  assert.equal(button.properties.get('left'), '372px');

  button.dispatch('click');
  assert.equal(window.isOpen(), false);
  assert.equal(window.dismissed, 1);
  assert.equal(scene.document.body.children.length, 0);
  assert.equal(button.listenerCount(), 0);

  window.open(scene.anchorHandle());
  scene.show();
  buttonOf(scene);
  window.close();
  assert.equal(scene.document.body.children.length, 0);
});
