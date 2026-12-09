import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StripOverflow, STRIP_OVERFLOW_PROPERTY } from '../../../src/modules/columnscroll/StripOverflow.js';
import { HIDDEN_ATTRIBUTE } from '../../../src/shared/tabs/HiddenAttribute.js';
import { FakeBrowser, FakeNode } from './fakes.js';

class Box {
  public scrollHeight = 0;
  public clientHeight = 0;
  public properties = new Map<string, string>();
  public style = {
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    setProperty: (name: string, value: string): void => void this.properties.set(name, value),
    removeProperty: (name: string): void => void this.properties.delete(name),
  };
}

class Window {
  public column = new Box();
  public strip = new Box();
  public watchers: Array<() => void> = [];
  public frames: Array<() => void> = [];

  public querySelector(selector: string): Box | null {
    return selector === '#column' ? this.column : selector === '#strip' ? this.strip : null;
  }

  public change(): void {
    this.watchers.forEach((watcher) => watcher());
    this.frames.splice(0).forEach((run) => run());
  }
}

function overflowOf(window: Window): StripOverflow {
  return new StripOverflow(
    window as unknown as Document,
    { column: '#column', strip: '#strip' },
    (_target, onChange) => {
      window.watchers.push(onChange);
      return (): void => void window.watchers.splice(0);
    },
    { schedule: (run) => window.frames.push(run) },
  );
}

test('sets the strip height on the column', () => {
  const window = new Window();
  window.strip.clientHeight = 658;
  window.strip.scrollHeight = 1353;
  overflowOf(window).start();
  assert.equal(window.column.properties.get(STRIP_OVERFLOW_PROPERTY), '695px');
});

test('updates the strip height when the tabs change', () => {
  const window = new Window();
  window.strip.clientHeight = 658;
  window.strip.scrollHeight = 1353;
  const overflow = overflowOf(window);
  overflow.start();
  window.strip.scrollHeight = 900;
  window.change();
  assert.equal(window.column.properties.get(STRIP_OVERFLOW_PROPERTY), '242px');
  window.strip.scrollHeight = 658;
  window.change();
  assert.equal(window.column.properties.get(STRIP_OVERFLOW_PROPERTY), '0px');
  overflow.stop();
  assert.equal(window.column.properties.has(STRIP_OVERFLOW_PROPERTY), false);
});

interface Page {
  browser: FakeBrowser;
  toolbar: FakeNode;
  column: FakeNode;
  frame: FakeNode;
  strip: FakeNode;
  slots: FakeNode[];
  overflow: StripOverflow;
}

const SELECTORS = { column: '#column', strip: '#strip' };
const SLOTS = 3;
let savedGlobals: Record<string, unknown> = {};

function pageOf(browser: FakeBrowser): Omit<Page, 'overflow'> {
  const toolbar = browser.node('#toolbar', browser.document);
  const column = browser.node('#column', browser.document);
  const frame = browser.node('#frame', column);
  const strip = browser.node('#strip', frame);
  const slots = Array.from({ length: SLOTS }, (_, index) => browser.node(`.slot-${index}`, strip));
  strip.clientHeight = 658;
  strip.scrollHeight = 1353;
  return { browser, toolbar, column, frame, strip, slots };
}

function started(): Page {
  const browser = new FakeBrowser();
  const globals = browser.globals();
  savedGlobals = Object.fromEntries(Object.keys(globals).map((name) => [name, Reflect.get(globalThis, name)]));
  Object.assign(globalThis, globals);
  const page = pageOf(browser);
  const overflow = new StripOverflow(browser.document as unknown as Document, SELECTORS);
  overflow.start();
  browser.settle();
  page.strip.reads = 0;
  return { ...page, overflow };
}

function reserved(page: Page): string | undefined {
  return page.column.properties.get(STRIP_OVERFLOW_PROPERTY);
}

afterEach(() => Object.assign(globalThis, savedGlobals));

test('measures again when a tab is added to the strip', () => {
  const page = started();
  page.strip.scrollHeight = 1400;
  page.strip.append(new FakeNode('.slot-new', page.browser));
  page.browser.settle();
  assert.equal(reserved(page), '742px');
  page.overflow.stop();
});

test('measures again when a tab is removed from the strip', () => {
  const page = started();
  page.strip.scrollHeight = 1300;
  page.slots[0]?.remove();
  page.browser.settle();
  assert.equal(reserved(page), '642px');
  page.overflow.stop();
});

test('measures again when a tab is hidden', () => {
  const page = started();
  page.strip.scrollHeight = 1310;
  page.slots[1]?.setAttribute(HIDDEN_ATTRIBUTE);
  page.browser.settle();
  assert.equal(reserved(page), '652px');
  page.overflow.stop();
});

test('measures again when a tab moves', () => {
  const page = started();
  page.strip.scrollHeight = 1320;
  page.slots[2]?.setAttribute('style');
  page.browser.settle();
  assert.equal(reserved(page), '662px');
  page.overflow.stop();
});

test('measures again when the strip changes size', () => {
  const page = started();
  page.frame.setAttribute('style');
  page.browser.resize(page.strip, 500);
  page.browser.settle();
  assert.equal(reserved(page), '853px');
  page.overflow.stop();
});

test('follows a replaced tab strip', () => {
  const page = started();
  const strip = new FakeNode('#strip', page.browser);
  strip.clientHeight = 600;
  strip.scrollHeight = 1000;
  page.strip.replaceWith(strip);
  page.browser.settle();
  assert.equal(reserved(page), '400px');
  strip.scrollHeight = 1100;
  strip.append(new FakeNode('.slot-new', page.browser));
  page.browser.settle();
  assert.equal(reserved(page), '500px');
  page.overflow.stop();
});

test('follows a replaced column', () => {
  const page = started();
  const column = new FakeNode('#column', page.browser);
  page.column.replaceWith(column);
  column.append(page.frame);
  page.browser.settle();
  assert.equal(column.properties.get(STRIP_OVERFLOW_PROPERTY), '695px');
  page.strip.scrollHeight = 1000;
  page.slots[0]?.remove();
  page.browser.settle();
  assert.equal(column.properties.get(STRIP_OVERFLOW_PROPERTY), '342px');
  page.overflow.stop();
});

test('removes the reserved height and stops measuring on stop', () => {
  const page = started();
  page.overflow.stop();
  page.strip.scrollHeight = 1400;
  page.slots[0]?.remove();
  page.browser.resize(page.strip, 500);
  page.browser.settle();
  assert.equal(reserved(page), undefined);
  assert.equal(page.strip.reads, 0);
});

test('does not measure for changes outside the tab strip', () => {
  const page = started();
  page.toolbar.setAttribute('style');
  page.toolbar.setAttribute('class');
  page.toolbar.append(new FakeNode('.button', page.browser));
  page.browser.settle();
  assert.equal(page.strip.reads, 0);
  page.overflow.stop();
});

test('does not measure for a change of tab state', () => {
  const page = started();
  page.slots.forEach((slot) => slot.setAttribute('class'));
  page.browser.settle();
  assert.equal(page.strip.reads, 0);
  page.overflow.stop();
});

test('does not measure again after writing the reserved height', () => {
  const page = started();
  page.strip.scrollHeight = 1400;
  page.slots[0]?.setAttribute('style');
  page.browser.settle();
  assert.equal(reserved(page), '742px');
  assert.equal(page.strip.reads, 1);
  page.overflow.stop();
});
