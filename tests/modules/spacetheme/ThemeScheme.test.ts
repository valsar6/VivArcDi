import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { ThemeScheme } from '../../../src/modules/spacetheme/ThemeScheme.js';
import { asElement } from '../../core/dom.js';
import { DARK_CLASS, DARK_SELECTOR, Frames, Observers, ThemeDocument } from './fakes.js';

function setUp(context: TestContext): { document: ThemeDocument; observers: Observers; frames: Frames; scheme: ThemeScheme } {
  const observers = new Observers();
  context.after(() => observers.uninstall());
  const document = new ThemeDocument();
  const frames = new Frames();
  return { document, observers, frames, scheme: new ThemeScheme(asElement(document.browser), DARK_SELECTOR, frames.timing) };
}

test('reads whether the theme in use is dark from the root', (context) => {
  const { document, scheme } = setUp(context);
  assert.equal(scheme.dark, false);
  document.browser.className = `tabs-left ${DARK_CLASS}`;
  assert.equal(scheme.dark, true);
});

test('reports a change of theme once and no other change of the root', (context) => {
  const { document, observers, frames, scheme } = setUp(context);
  let changes = 0;
  scheme.start(() => (changes += 1));
  document.browser.className = 'tabs-left address-top';
  observers.report();
  frames.run();
  assert.equal(changes, 0);
  document.browser.className = `tabs-left ${DARK_CLASS}`;
  observers.report();
  observers.report();
  frames.run();
  assert.equal(changes, 1);
  observers.report();
  frames.run();
  assert.equal(changes, 1);
});

test('stops following the theme, also with a change waiting', (context) => {
  const { document, observers, frames, scheme } = setUp(context);
  let changes = 0;
  scheme.start(() => (changes += 1));
  document.browser.className = DARK_CLASS;
  observers.report();
  scheme.stop();
  frames.run();
  assert.equal(changes, 0);
  assert.equal(observers.callbacks.size, 0);
});
