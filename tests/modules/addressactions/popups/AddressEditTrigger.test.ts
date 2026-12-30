import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressEditTrigger, IGNORE_FOCUS_MS } from '../../../../src/modules/addressactions/popups/AddressEditTrigger.js';
import type { AddressEditTriggerDependencies } from '../../../../src/modules/addressactions/popups/AddressEditTrigger.js';
import { ManualTimers } from '../../copyurl/fakes.js';
import { FakeDocument, PopupElement } from './fakes.js';

const IGNORE =
  ':is(.SiteInfoButton, .BookmarkButton, [data-vivarcdi-address-actions], [data-vivarcdi-address-edit-info])';

class PressTarget extends PopupElement {
  public readonly ignored: boolean;

  constructor(tagName: string, ignored = false) {
    super(tagName);
    this.ignored = ignored;
  }

  public closest(selector: string): PressTarget | null {
    if (selector !== IGNORE) {
      return null;
    }
    if (this.ignored) {
      return this;
    }
    const parent = this.parent;
    return parent instanceof PressTarget ? parent.closest(selector) : null;
  }
}

interface Setup {
  document: FakeDocument;
  field: PressTarget;
  input: PressTarget;
  group: PressTarget;
  info: PressTarget;
  siteInfo: PressTarget;
  bookmark: PressTarget;
  timers: ManualTimers;
  opened: HTMLElement[];
  state: { open: boolean };
  capture: unknown[];
  captureRemoved: unknown[];
  trigger: AddressEditTrigger;
}

function setup(): Setup {
  const document = new FakeDocument();
  const field = new PressTarget('div');
  const input = new PressTarget('input');
  const group = new PressTarget('div', true);
  const info = new PressTarget('button', true);
  const siteInfo = new PressTarget('button', true);
  const bookmark = new PressTarget('button', true);
  field.append(input, group, info, siteInfo, bookmark);

  const capture: unknown[] = [];
  const captureRemoved: unknown[] = [];
  const add = document.addEventListener.bind(document);
  const remove = document.removeEventListener.bind(document);
  document.addEventListener = (type: string, listener: (event: Event) => void, options?: unknown): void => {
    if (type === 'pointerdown') {
      capture.push(options);
    }
    add(type, listener);
  };
  document.removeEventListener = (type: string, listener: (event: Event) => void, options?: unknown): void => {
    if (type === 'pointerdown') {
      captureRemoved.push(options);
    }
    remove(type, listener);
  };

  const timers = new ManualTimers();
  const opened: HTMLElement[] = [];
  const state = { open: false };
  const dependencies: AddressEditTriggerDependencies = {
    document: document as unknown as Document,
    field: () => field as unknown as HTMLElement,
    isOpen: () => state.open,
    open: (anchor: HTMLElement): void => {
      opened.push(anchor);
      state.open = true;
    },
    ignore: () => IGNORE,
    timers,
  };
  const trigger = new AddressEditTrigger(dependencies);
  return { document, field, input, group, info, siteInfo, bookmark, timers, opened, state, capture, captureRemoved, trigger };
}

function press(document: FakeDocument, target: unknown, trusted = true): void {
  document.press(target, trusted);
}

function focus(document: FakeDocument, target: unknown): void {
  [...(document.listeners.get('focusin') ?? [])].forEach((listener) => listener({ target } as unknown as Event));
}

function click(document: FakeDocument, target: unknown, trusted = true): void {
  [...(document.listeners.get('click') ?? [])].forEach((listener) =>
    listener({ target, isTrusted: trusted } as unknown as Event),
  );
}

test('address edit popup opens over the pill without moving the layout', () => {
  const scene = setup();
  scene.trigger.start();
  const fieldElement = scene.field as unknown as HTMLElement;

  assert.deepEqual(scene.capture, [true]);

  press(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);
  assert.equal(scene.state.open, true);

  scene.opened.length = 0;
  scene.state.open = false;

  for (const target of [scene.group, scene.info, scene.siteInfo, scene.bookmark]) {
    press(scene.document, target);
  }
  assert.deepEqual(scene.opened, []);

  focus(scene.document, scene.siteInfo);
  assert.deepEqual(scene.opened, []);

  scene.timers.fire();
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);
  assert.equal(scene.state.open, true);

  scene.opened.length = 0;
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, []);

  scene.state.open = false;
  press(scene.document, scene.input, false);
  assert.deepEqual(scene.opened, []);

  scene.trigger.stop();
  assert.equal(scene.document.listeners.get('pointerdown')?.size ?? 0, 0);
  assert.equal(scene.document.listeners.get('focusin')?.size ?? 0, 0);
  assert.equal(scene.document.count(), 0);
  assert.deepEqual(scene.captureRemoved, [true]);

  press(scene.document, scene.input);
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, []);
});

test('address edit trigger ignores a focusin that follows an ignored press within the interval', () => {
  const scene = setup();
  scene.trigger.start();

  press(scene.document, scene.siteInfo);
  const delays = [...scene.timers.pending.values()].map((timer) => timer.delayMs);
  assert.deepEqual(delays, [IGNORE_FOCUS_MS]);

  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, []);
  assert.equal(scene.timers.pending.size, 1);
});

test('address edit trigger opens on a focusin with no recent ignored press', () => {
  const scene = setup();
  scene.trigger.start();
  const fieldElement = scene.field as unknown as HTMLElement;

  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);

  scene.opened.length = 0;
  scene.state.open = false;
  press(scene.document, scene.siteInfo);
  scene.timers.fire();
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);
});

test('address edit trigger opens on the click fallback', () => {
  const scene = setup();
  scene.trigger.start();
  const fieldElement = scene.field as unknown as HTMLElement;

  click(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);

  scene.trigger.stop();
  assert.equal(scene.document.listeners.get('click')?.size ?? 0, 0);
});

test('address edit trigger clears the ignored mark and its timer', () => {
  const scene = setup();
  scene.trigger.start();
  const fieldElement = scene.field as unknown as HTMLElement;

  press(scene.document, scene.siteInfo);
  scene.timers.fire();
  assert.equal(scene.timers.pending.size, 0);
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);

  scene.opened.length = 0;
  scene.state.open = false;
  press(scene.document, scene.siteInfo);
  scene.trigger.stop();
  assert.equal(scene.timers.pending.size, 0);
  scene.trigger.start();
  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);

  scene.opened.length = 0;
  scene.state.open = false;
  press(scene.document, scene.siteInfo);
  assert.equal(scene.timers.pending.size, 1);
  press(scene.document, scene.input);
  assert.deepEqual(scene.opened, [fieldElement]);
  assert.equal(scene.timers.pending.size, 0);

  scene.state.open = false;
  focus(scene.document, scene.input);
  assert.equal(scene.opened.length, 2);
});

test('address edit trigger restarts the interval on a second ignored press', () => {
  const scene = setup();
  scene.trigger.start();

  press(scene.document, scene.siteInfo);
  const [first] = [...scene.timers.pending.keys()];
  press(scene.document, scene.bookmark);

  assert.equal(scene.timers.pending.has(first as number), false);
  const delays = [...scene.timers.pending.values()].map((timer) => timer.delayMs);
  assert.deepEqual(delays, [IGNORE_FOCUS_MS]);
});

test('address edit trigger ignores the focus of a control inside the field', () => {
  const scene = setup();
  scene.trigger.start();

  for (const target of [scene.group, scene.info, scene.siteInfo, scene.bookmark]) {
    focus(scene.document, target);
  }
  assert.deepEqual(scene.opened, []);
  assert.equal(scene.timers.pending.size, 0);

  focus(scene.document, scene.input);
  assert.deepEqual(scene.opened, [scene.field as unknown as HTMLElement]);
});

test('address edit trigger keeps the selection through the press that opens', () => {
  const scene = setup();
  const send = (type: string, target: unknown): number => {
    let prevented = 0;
    const event = { type, target, isTrusted: true, preventDefault: (): void => { prevented += 1; } };
    scene.document.fire(type, event);
    return prevented;
  };
  scene.trigger.start();
  const resting = scene.document.count();

  press(scene.document, scene.input);
  assert.equal(send('mousedown', scene.input), 1);
  assert.equal(scene.document.count(), resting);
  assert.equal(send('mousedown', scene.input), 0);

  press(scene.document, scene.input);
  assert.equal(send('mousedown', scene.input), 0);

  for (const end of ['pointerup', 'pointercancel']) {
    scene.state.open = false;
    press(scene.document, scene.input);
    send(end, scene.input);
    assert.equal(scene.document.count(), resting);
    assert.equal(send('mousedown', scene.input), 0);
  }

  scene.state.open = false;
  press(scene.document, scene.input);
  assert.equal(send('mousedown', new PressTarget('div')), 0);
  assert.equal(scene.document.count(), resting);

  scene.state.open = false;
  press(scene.document, scene.siteInfo);
  assert.equal(send('mousedown', scene.siteInfo), 0);
  click(scene.document, scene.input);
  assert.equal(send('mousedown', scene.input), 0);

  scene.state.open = false;
  press(scene.document, scene.input);
  scene.trigger.stop();
  assert.equal(scene.document.count(), 0);
});
