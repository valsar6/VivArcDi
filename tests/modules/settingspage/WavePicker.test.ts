import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { WavesService } from '../../../src/modules/settingspage/WavesBridge.js';
import {
  WAVE_CHECK_ATTRIBUTE,
  WAVE_CONFIRM_ATTRIBUTE,
  WAVE_NAME_ATTRIBUTE,
  WAVE_POPOVER_ATTRIBUTE,
  WAVE_PREVIEW_ATTRIBUTE,
  WAVE_ROW_ATTRIBUTE,
  WAVE_ROW_ICON_ATTRIBUTE,
  WAVE_STATUS_ATTRIBUTE,
  WavePicker,
} from '../../../src/modules/settingspage/WavePicker.js';
import { CONFIRM_BUTTON, CONFIRM_LOSS_TEXT, CONFIRM_TEXT } from '../../../src/modules/settingspage/bridge/WavesProtocol.js';
import type { WaveInfo } from '../../../src/modules/settingspage/bridge/WavesProtocol.js';
import { DomDocument, asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { SilentSink } from '../../loader/fakes.js';
import { event } from '../pinned/fakes.js';

const WAVES: readonly WaveInfo[] = [
  { id: 'still-water', name: 'Still water', italianName: "Specchio d'acqua", icon: '<svg data-wave="still-water"></svg>', keepsCopy: false, preview: { before: [], after: [] } },
  { id: 'ripple', name: 'Ripple', italianName: 'Increspatura', icon: '<svg data-wave="ripple"></svg>', keepsCopy: true, preview: { before: [], after: [] } },
  { id: 'swell', name: 'Swell', italianName: 'Flutto', icon: '<svg data-wave="swell"></svg>', keepsCopy: true, preview: { before: [], after: [] } },
  { id: 'breaking-wave', name: 'Breaking wave', italianName: 'Cavallone', icon: '<svg data-wave="breaking-wave"></svg>', keepsCopy: true, preview: { before: [], after: [] } },
];

class FakeWaves implements WavesService {
  public waves: readonly WaveInfo[] = WAVES;
  public chosen: Array<[string, boolean]> = [];
  public confirmation = false;
  public asked: string[] = [];
  public failure: Error | null = null;
  #current: string | null;

  constructor(current: string | null) {
    this.#current = current;
  }

  public current(): string | null {
    return this.#current;
  }

  public needsConfirmation(id: string): boolean {
    this.asked.push(id);
    return this.confirmation;
  }

  public choose(id: string, choice: { readonly confirmed: boolean }): Promise<void> {
    this.chosen.push([id, choice.confirmed]);
    return this.failure === null ? Promise.resolve() : Promise.reject(this.failure);
  }

  public onChange(): () => void {
    return (): void => undefined;
  }
}

interface Setup {
  document: DomDocument;
  host: DomNode;
  anchor: DomNode;
  service: FakeWaves;
  picker: WavePicker;
  opened: { count: number };
}

function setUp(current: string | null): Setup {
  const document = new DomDocument();
  document.defaultView = { innerWidth: 1200, innerHeight: 800 };
  const host = document.createElement('div');
  const anchor = document.createElement('button');
  const caret = document.createElement('button');
  const service = new FakeWaves(current);
  const opened = { count: 0 };
  const picker = new WavePicker({
    document: asDocument(document),
    service,
    anchor: asElement(anchor),
    caret: asElement(caret),
    host: (): HTMLElement => asElement(host),
    openSettings: (): void => void (opened.count += 1),
    logger: new Logger('test', new SilentSink()),
  });
  return { document, host, anchor, service, picker, opened };
}

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const popoverOf = (host: DomNode): DomNode | undefined => host.children.find((child) => child.hasAttribute(WAVE_POPOVER_ATTRIBUTE));
const rowsOf = (host: DomNode): DomNode[] => popoverOf(host)?.descendants().filter((node) => node.hasAttribute(WAVE_ROW_ATTRIBUTE)) ?? [];
const rowByName = (host: DomNode, id: string): DomNode | undefined => rowsOf(host).find((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE) === id);
const partOf = (row: DomNode, attribute: string): DomNode | undefined => row.children.find((child) => child.hasAttribute(attribute));
const hasCheck = (row: DomNode | undefined): boolean => row?.children.some((child) => child.hasAttribute(WAVE_CHECK_ATTRIBUTE)) ?? false;
const named = (row: DomNode): string | null | undefined => partOf(row, WAVE_NAME_ATTRIBUTE)?.textContent;

const key = (document: DomDocument, name: string): void => {
  document.emit('keydown', { ...event('keydown', { key: name }) });
};
const pointer = (document: DomDocument, target: DomNode): void => {
  document.emit('pointerdown', { ...event('pointerdown', { target }) });
};
const statusOf = (host: DomNode): DomNode | undefined => popoverOf(host)?.descendants().find((node) => node.hasAttribute(WAVE_STATUS_ATTRIBUTE));
const confirmOf = (host: DomNode): DomNode | undefined => popoverOf(host)?.descendants().find((node) => node.hasAttribute(WAVE_CONFIRM_ATTRIBUTE));
const clickNumber = (node: DomNode | undefined, detail: number): void => node?.bubble({ type: 'click', target: node, detail } as unknown as Event);

const WINDOW_HEIGHT = 800;
const EDGE = 8;
const SHORT = 190;
const TALL = 270;

/** Puts the button near the bottom edge and makes the popover as tall as its message needs. */
function growWithMessage(setup: Setup): void {
  setup.anchor.rect = { left: 8, right: 34, top: 770, bottom: 796 };
  const append = setup.host.append.bind(setup.host);
  setup.host.append = (...nodes): void => {
    append(...nodes);
    const popover = popoverOf(setup.host);
    if (popover === undefined) return;
    popover.getBoundingClientRect = (): ReturnType<DomNode['getBoundingClientRect']> => {
      const height = statusOf(setup.host)?.textContent ? TALL : SHORT;
      return { left: 0, right: 240, top: 0, bottom: height, height };
    };
  };
}

const bottomOf = (host: DomNode): number => {
  const popover = popoverOf(host);
  return parseFloat(popover?.properties.get('top') ?? '') + (popover?.getBoundingClientRect().height ?? NaN);
};

const resetFocus = (rows: DomNode[]): void => rows.forEach((row) => void (row.focused = false));

test('lists the four waves in order with the current one checked', () => {
  const setup = setUp('ripple');
  setup.picker.open();
  const rows = rowsOf(setup.host);
  assert.deepEqual(rows.map((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE)), ['still-water', 'ripple', 'swell', 'breaking-wave']);
  assert.deepEqual(rows.map(named), ["Specchio d'acqua", 'Increspatura', 'Flutto', 'Cavallone']);
  rows.forEach((row, index) => {
    assert.equal(Reflect.get(partOf(row, WAVE_ROW_ICON_ATTRIBUTE) as DomNode, 'innerHTML'), WAVES[index]?.icon);
    assert.ok(partOf(row, WAVE_PREVIEW_ATTRIBUTE));
  });
  assert.deepEqual(rows.filter((row) => row.getAttribute('aria-checked') === 'true').map((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE)), ['ripple']);
  assert.deepEqual(rows.filter(hasCheck).map((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE)), ['ripple']);
  assert.equal(popoverOf(setup.host)?.getAttribute('role'), 'dialog');
  setup.picker.stop();
});

test('applies a wave through the service without a confirmation', async () => {
  const setup = setUp(null);
  setup.picker.open();
  rowByName(setup.host, 'swell')?.click();
  await settle();
  assert.deepEqual(setup.service.chosen, [['swell', false]]);
  assert.equal(setup.picker.isOpen, false);
  assert.equal(popoverOf(setup.host), undefined);
  assert.equal(setup.anchor.focused, true);
  setup.picker.stop();
});

test('asks before replacing custom lists in the popover', async () => {
  const setup = setUp('still-water');
  setup.service.confirmation = true;
  setup.picker.open();
  rowByName(setup.host, 'swell')?.click();
  await settle();
  assert.deepEqual(setup.service.chosen, []);
  const popover = popoverOf(setup.host);
  const status = popover?.descendants().find((node) => node.hasAttribute(WAVE_STATUS_ATTRIBUTE));
  assert.ok(status?.textContent.includes(CONFIRM_TEXT));
  const confirm = popover?.descendants().find((node) => node.hasAttribute(WAVE_CONFIRM_ATTRIBUTE));
  assert.equal(confirm?.textContent, CONFIRM_BUTTON);
  confirm?.click();
  await settle();
  assert.deepEqual(setup.service.chosen, [['swell', true]]);
  assert.equal(setup.picker.isOpen, false);
  setup.picker.stop();
});

test('the popover says when still water loses edits', async () => {
  const setup = setUp('ripple');
  setup.service.confirmation = true;
  setup.picker.open();
  rowByName(setup.host, 'still-water')?.click();
  await settle();
  assert.equal(CONFIRM_LOSS_TEXT, 'Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.');
  assert.ok(statusOf(setup.host)?.textContent.includes(CONFIRM_LOSS_TEXT));
  assert.equal(confirmOf(setup.host)?.textContent, CONFIRM_BUTTON);
  rowByName(setup.host, 'swell')?.click();
  await settle();
  assert.ok(statusOf(setup.host)?.textContent.includes(CONFIRM_TEXT));
  assert.deepEqual(setup.service.asked, ['still-water', 'swell']);
  assert.deepEqual(setup.service.chosen, []);
  setup.picker.stop();
});

test('the popover does not ask when the current wave is chosen again', async () => {
  const setup = setUp('still-water');
  setup.service.confirmation = true;
  setup.picker.open();
  rowByName(setup.host, 'still-water')?.click();
  await settle();
  assert.deepEqual(setup.service.chosen, [['still-water', false]]);
  assert.equal(setup.picker.isOpen, false);
  setup.picker.stop();
});

test('the popover stays inside the window when it shows the confirmation or a message', async () => {
  const setup = setUp('still-water');
  growWithMessage(setup);
  setup.service.confirmation = true;
  setup.picker.open();
  assert.equal(bottomOf(setup.host), WINDOW_HEIGHT - EDGE);
  rowByName(setup.host, 'swell')?.click();
  await settle();
  assert.ok(confirmOf(setup.host));
  assert.equal(bottomOf(setup.host), WINDOW_HEIGHT - EDGE);
  setup.picker.stop();

  setup.service.confirmation = false;
  setup.service.failure = new Error('the address field would be lost');
  setup.picker.open();
  rowByName(setup.host, 'swell')?.click();
  await settle();
  assert.equal(statusOf(setup.host)?.textContent, 'the address field would be lost');
  assert.equal(bottomOf(setup.host), WINDOW_HEIGHT - EDGE);
  setup.picker.stop();
});

test('the second click of a double click does not confirm', async () => {
  const setup = setUp('still-water');
  setup.service.confirmation = true;
  setup.picker.open();
  rowByName(setup.host, 'breaking-wave')?.click();
  await settle();
  clickNumber(confirmOf(setup.host), 2);
  await settle();
  assert.deepEqual(setup.service.chosen, []);
  assert.equal(setup.picker.isOpen, true);
  clickNumber(confirmOf(setup.host), 1);
  await settle();
  assert.deepEqual(setup.service.chosen, [['breaking-wave', true]]);
  setup.picker.stop();
});

test('follows the current wave without a reload', () => {
  const setup = setUp('ripple');
  setup.picker.open();
  setup.picker.setCurrent('swell');
  assert.equal(rowByName(setup.host, 'ripple')?.getAttribute('aria-checked'), 'false');
  assert.equal(rowByName(setup.host, 'ripple')?.getAttribute('tabindex'), '-1');
  assert.equal(rowByName(setup.host, 'swell')?.getAttribute('aria-checked'), 'true');
  assert.equal(rowByName(setup.host, 'swell')?.getAttribute('tabindex'), '0');
  assert.equal(hasCheck(rowByName(setup.host, 'ripple')), false);
  assert.equal(hasCheck(rowByName(setup.host, 'swell')), true);
  setup.picker.setCurrent(null);
  assert.equal(rowsOf(setup.host).some((row) => row.getAttribute('aria-checked') === 'true'), false);
  assert.equal(rowsOf(setup.host).some(hasCheck), false);
  setup.picker.stop();
});

test('moves with the arrow keys, chooses with enter and closes on escape', async () => {
  const setup = setUp('ripple');
  setup.picker.open();
  const rows = rowsOf(setup.host);
  assert.equal(rows[1]?.focused, true);
  resetFocus(rows);
  key(setup.document, 'ArrowDown');
  assert.equal(rows[2]?.focused, true);
  resetFocus(rows);
  key(setup.document, 'ArrowDown');
  assert.equal(rows[3]?.focused, true);
  resetFocus(rows);
  key(setup.document, 'ArrowDown');
  assert.equal(rows[0]?.focused, true);
  resetFocus(rows);
  key(setup.document, 'ArrowUp');
  assert.equal(rows[3]?.focused, true);
  rows[3]?.click();
  await settle();
  assert.deepEqual(setup.service.chosen, [['breaking-wave', false]]);
  assert.equal(setup.picker.isOpen, false);
  setup.anchor.focused = false;
  setup.picker.open();
  key(setup.document, 'Escape');
  assert.equal(setup.picker.isOpen, false);
  assert.equal(setup.anchor.focused, true);
  setup.picker.stop();
});

test('an outside click closes the popover', () => {
  const setup = setUp('ripple');
  setup.picker.open();
  pointer(setup.document, setup.document.createElement('div'));
  assert.equal(setup.picker.isOpen, false);
  assert.equal(setup.anchor.focused, true);
  assert.equal(setup.opened.count, 0);
  setup.picker.stop();
});
