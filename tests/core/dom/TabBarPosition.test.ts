import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TabBarPosition } from '../../../src/core/dom/TabBarPosition.js';
import { BROWSER_SELECTOR, DomDocument, asDocument } from '../dom.js';

function positionWith(className: string | null): TabBarPosition {
  const document = new DomDocument();
  document.browserElement = className === null ? null : document.createElement('div');
  if (document.browserElement !== null && className !== null) {
    document.browserElement.className = className;
  }
  return new TabBarPosition(asDocument(document), BROWSER_SELECTOR);
}

test('a bar is vertical only when Vivaldi marks the window left or right', () => {
  assert.equal(positionWith('tabs-left').vertical, true);
  assert.equal(positionWith('theme-dark tabs-right').vertical, true);
  assert.equal(positionWith('auto-hide tabs-left').vertical, true);
  assert.equal(positionWith('').vertical, false);
  assert.equal(positionWith('theme-dark').vertical, false);
  assert.equal(positionWith('tabs-off').vertical, false);
  assert.equal(positionWith(null).vertical, false);
});
