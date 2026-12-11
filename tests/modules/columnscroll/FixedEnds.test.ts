import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANCHOR_ATTRIBUTE, TOP_PLACE } from '../../../src/core/dom/TabBarAnchor.js';
import {
  FIXED_BOTTOM_ATTRIBUTE,
  FIXED_BOTTOM_END,
  FIXED_FOOTER,
  FIXED_TOP_ATTRIBUTE,
  FIXED_TOP_BAR,
  FIXED_TOP_END,
  FixedEnds,
} from '../../../src/modules/columnscroll/FixedEnds.js';
import type { SizeWatch } from '../../../src/modules/columnscroll/FixedEnds.js';
import { STRIP_FRAME_ATTRIBUTE } from '../../../src/modules/columnscroll/StripOverflow.js';
import { BOTTOM_FOOTER } from '../../../src/shared/tabs/TabBarMarks.js';

const TOP = '.before';
const BOTTOM = '.after';
const TOP_HOST = `[${ANCHOR_ATTRIBUTE}="${TOP_PLACE}"]`;

class Part {
  public selector: string;
  public children: Part[] = [];
  public attributes = new Set<string>();
  public properties = new Map<string, string>();
  public writes: string[] = [];
  public height = 0;
  public top = 0;
  public reads = 0;
  public scrollHeight = 0;
  public clientHeight = 0;
  public position = 'static';
  public style = {
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    setProperty: (name: string, value: string): void => {
      this.writes.push(name);
      this.properties.set(name, value);
    },
    removeProperty: (name: string): void => void this.properties.delete(name),
  };

  constructor(selector = '') {
    this.selector = selector;
  }

  public matches(selector: string): boolean {
    return selector === this.selector;
  }

  public getBoundingClientRect(): { top: number; bottom: number; height: number } {
    this.reads += 1;
    return { top: this.top, bottom: this.top + this.height, height: this.height };
  }

  public setAttribute(name: string): void {
    this.attributes.add(name);
  }

  public removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  public hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
}

interface Column {
  column: Part;
  top: Part;
  host: Part;
  bottom: Part;
  footer: Part;
  frame: Part;
}

const COLUMN_HEIGHT = 700;
const FOOTER_TOP = 664;

function columnOf(): Column {
  const column = new Part();
  const parts = { top: new Part(TOP), host: new Part(TOP_HOST), bottom: new Part(BOTTOM), footer: new Part(BOTTOM_FOOTER), frame: new Part(`[${STRIP_FRAME_ATTRIBUTE}]`) };
  column.height = COLUMN_HEIGHT;
  parts.top.height = 36;
  parts.host.height = 100.4;
  parts.bottom.height = 6;
  parts.bottom.top = FOOTER_TOP - parts.bottom.height;
  parts.footer.height = 36;
  parts.footer.top = FOOTER_TOP;
  column.children = [parts.top, parts.host, parts.frame, parts.bottom, parts.footer];
  return { column, ...parts };
}

function overflowing(column: Part): void {
  column.scrollHeight = 1400;
  column.clientHeight = COLUMN_HEIGHT;
}

interface Setup {
  ends: FixedEnds;
  observed: Set<unknown>;
  resize: () => void;
  flush: () => void;
}

function setup(): Setup {
  const frames: Array<() => void> = [];
  const observed = new Set<unknown>();
  let onResize = (): void => undefined;
  const sizes = (callback: () => void): SizeWatch => {
    onResize = callback;
    return {
      observe: (element): void => void observed.add(element),
      unobserve: (element): void => void observed.delete(element),
      disconnect: (): void => observed.clear(),
    };
  };
  const document = { defaultView: { getComputedStyle: (element: Part): { position: string } => ({ position: element.position }) } };
  const ends = new FixedEnds(document as unknown as Document, { top: TOP, bottom: BOTTOM }, { sizes, timing: { schedule: (run): number => frames.push(run), cancel: (): void => void frames.splice(0) } });
  return { ends, observed, resize: () => onResize(), flush: () => frames.splice(0).forEach((run) => run()) };
}

const asColumn = (part: Part): HTMLElement => part as unknown as HTMLElement;

test('the fixed ends follow a new column', () => {
  const { ends, observed, flush } = setup();
  const first = columnOf();
  ends.sync(asColumn(first.column));
  flush();
  assert.ok(first.top.hasAttribute(FIXED_TOP_ATTRIBUTE));
  assert.ok(first.bottom.hasAttribute(FIXED_BOTTOM_ATTRIBUTE));
  assert.equal(first.column.properties.get(FIXED_TOP_BAR), '36px');
  const second = columnOf();
  ends.sync(asColumn(second.column));
  flush();
  assert.equal(first.top.hasAttribute(FIXED_TOP_ATTRIBUTE), false);
  assert.equal(first.bottom.hasAttribute(FIXED_BOTTOM_ATTRIBUTE), false);
  assert.equal(first.column.properties.size, 0);
  assert.ok(second.top.hasAttribute(FIXED_TOP_ATTRIBUTE));
  assert.ok(second.bottom.hasAttribute(FIXED_BOTTOM_ATTRIBUTE));
  assert.equal(second.column.properties.get(FIXED_TOP_END), '137px');
  assert.deepEqual([...observed], [second.column, second.top, second.host, second.bottom, second.footer, second.frame]);
  ends.sync(null);
  assert.equal(second.top.hasAttribute(FIXED_TOP_ATTRIBUTE), false);
  assert.equal(observed.size, 0);
  ends.sync(asColumn(second.column));
  ends.stop();
  assert.equal(second.top.hasAttribute(FIXED_TOP_ATTRIBUTE), false);
  assert.equal(second.bottom.hasAttribute(FIXED_BOTTOM_ATTRIBUTE), false);
  assert.equal(second.column.properties.size, 0);
  assert.equal(observed.size, 0);
});

test('the fixed ends write a height only when it changes', () => {
  const { ends, resize, flush } = setup();
  const { column, top, bottom, footer } = columnOf();
  bottom.height = 582;
  bottom.top = FOOTER_TOP - bottom.height;
  ends.sync(asColumn(column));
  flush();
  assert.deepEqual(Object.fromEntries(column.properties), {
    [FIXED_TOP_BAR]: '36px',
    [FIXED_TOP_END]: '137px',
    [FIXED_FOOTER]: '36px',
    [FIXED_BOTTOM_END]: '0px',
  });
  column.writes = [];
  resize();
  flush();
  ends.sync(asColumn(column));
  flush();
  assert.deepEqual(column.writes, []);
  bottom.height = 6;
  bottom.top = FOOTER_TOP - bottom.height;
  overflowing(column);
  resize();
  flush();
  assert.deepEqual(column.writes, [FIXED_BOTTOM_END]);
  assert.equal(column.properties.get(FIXED_BOTTOM_END), '42px');
  column.writes = [];
  footer.position = 'absolute';
  top.height = 40;
  resize();
  flush();
  assert.deepEqual(column.writes, [FIXED_TOP_BAR, FIXED_TOP_END, FIXED_FOOTER]);
  assert.equal(column.properties.get(FIXED_FOOTER), '0px');
  assert.equal(column.properties.get(FIXED_BOTTOM_END), '42px');
  ends.stop();
});

test('the bottom end counts the buttons that stand above the bottom toolbar', () => {
  const { ends, observed, flush } = setup();
  const { column, bottom } = columnOf();
  overflowing(column);
  const button = new Part('.button-toolbar');
  button.height = 33;
  button.top = bottom.top - button.height;
  bottom.children = [button, new Part('.toolbar-spacer-flexible')];
  ends.sync(asColumn(column));
  flush();
  assert.ok(observed.has(button));
  assert.equal(column.properties.get(FIXED_BOTTOM_END), `${COLUMN_HEIGHT - button.top}px`);
  ends.stop();
});

test('the fixed ends measure only when a part comes, goes or changes size', () => {
  const { ends, resize, flush } = setup();
  const { column, bottom } = columnOf();
  overflowing(column);
  ends.sync(asColumn(column));
  flush();
  const reads = (): number => column.reads + bottom.reads;
  const before = reads();
  ends.sync(asColumn(column));
  flush();
  assert.equal(reads(), before);
  resize();
  flush();
  assert.ok(reads() > before);
  const measured = reads();
  bottom.children = [new Part('.button-toolbar')];
  ends.sync(asColumn(column));
  flush();
  assert.ok(reads() > measured);
  ends.stop();
});

test('the fixed ends mark only the toolbars that are children of the column', () => {
  const { ends, observed, flush } = setup();
  const column = new Part();
  const wrapper = new Part('.wrapper');
  const nested = new Part(TOP);
  nested.height = 36;
  wrapper.children = [nested];
  const bottom = new Part(BOTTOM);
  bottom.height = 6;
  column.children = [wrapper, bottom];
  ends.sync(asColumn(column));
  flush();
  assert.equal(nested.hasAttribute(FIXED_TOP_ATTRIBUTE), false);
  assert.ok(bottom.hasAttribute(FIXED_BOTTOM_ATTRIBUTE));
  assert.equal(observed.has(nested), false);
  assert.equal(column.properties.get(FIXED_TOP_BAR), '0px');
  assert.equal(column.properties.get(FIXED_TOP_END), '0px');
  ends.stop();
});
