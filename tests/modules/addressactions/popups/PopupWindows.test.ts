import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PopupScene } from './fakes.js';

test('the mediator closes the open window when another claims', () => {
  const scene = new PopupScene();
  const first = scene.window();
  const second = scene.window('extension');
  first.open(scene.anchorHandle());
  scene.show();
  second.open(scene.anchorHandle());
  assert.equal(first.isOpen(), false);
  assert.equal(first.dismissed, 1);
  assert.equal(second.isOpen(), true);
});

test('the mediator lets a closed window go without closing the one that holds the place', () => {
  const scene = new PopupScene();
  const first = scene.window();
  const second = scene.window('extension');
  first.open(scene.anchorHandle());
  first.close();
  second.open(scene.anchorHandle());
  scene.windows.free(first);
  assert.equal(second.isOpen(), true);
  assert.equal(second.dismissed, 0);
});
