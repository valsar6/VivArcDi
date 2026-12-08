import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { SingleColumn } from '../../../src/modules/singlecolumn/SingleColumn.js';
import { LibraryEntries } from '../../../src/shared/library/LibraryEntries.js';
import { asDocument } from '../../core/dom.js';
import { immediateFrames } from '../folders/fakes.js';
import { context, libraryButton, MenuDocument, noTimers, SELECTOR_VALUES, startColumn, withObserver } from './fakes.js';

let restore = (): void => undefined;

beforeEach(() => {
  restore = withObserver();
});

afterEach(() => restore());

test('the bottom row starts with library', () => {
  const document = new MenuDocument();
  const hosted: boolean[] = [];
  LibraryEntries.of(asDocument(document)).onHosted((value) => hosted.push(value));
  const module = startColumn(document);
  const footer = document.container.children.at(-1);
  assert.ok(footer?.hasAttribute('data-vivarcdi-library-footer'));
  const button = libraryButton(document);
  assert.equal(button.tagName, 'BUTTON');
  assert.equal(button.parentElement, footer);
  assert.equal(button.getAttribute('type'), 'button');
  assert.equal(button.getAttribute('aria-label'), 'Library');
  assert.equal(button.getAttribute('title'), 'Library');
  assert.equal(button.getAttribute('aria-haspopup'), 'menu');
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(button.textContent, '');
  assert.equal(button.children[0]?.tagName, 'SVG');
  assert.equal(button.children[0]?.getAttribute('aria-hidden'), 'true');
  assert.ok(document.browser.hasAttribute('data-vivarcdi-single-column'));
  assert.deepEqual(hosted, [false, true]);
  module.stop();
});

test('stop removes the library button, its mark, its menu and its claim', () => {
  const document = new MenuDocument();
  const hosted: boolean[] = [];
  const module = startColumn(document);
  LibraryEntries.of(asDocument(document)).onHosted((value) => hosted.push(value));
  libraryButton(document).click();
  assert.ok(document.menu());
  module.stop();
  assert.equal(document.menu(), undefined);
  assert.deepEqual(document.container.children, []);
  assert.ok(!document.browser.hasAttribute('data-vivarcdi-single-column'));
  assert.deepEqual(hosted, [true, false]);
  assert.equal([...document.listeners.values()].flat().length, 0);
});

const withoutSelector = (...names: string[]): Record<string, string> =>
  Object.fromEntries(Object.entries(SELECTOR_VALUES).filter(([name]) => !names.includes(name)));

test('stays off with one warning and no mark when something it needs is missing', () => {
  const cases = [withoutSelector('panelSwitchButton'), withoutSelector('tabsContainer'), { ...SELECTOR_VALUES, browser: '#gone' }];
  for (const selectors of cases) {
    const document = new MenuDocument();
    const warnings: string[] = [];
    const module = new SingleColumn({ frames: immediateFrames, timers: noTimers });
    module.start(context(document, warnings, selectors));
    assert.equal(warnings.length, 1);
    assert.match(warnings[0] ?? '', /^the single column is off: /);
    assert.deepEqual(document.container.children, []);
    assert.ok(!document.browser.hasAttribute('data-vivarcdi-single-column'));
    module.stop();
  }
});
