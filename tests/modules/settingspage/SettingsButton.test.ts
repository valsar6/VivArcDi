import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Notices } from '../../../src/core/dom/Notices.js';
import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { OPEN_FAILED_TEXT, SettingsOpener } from '../../../src/modules/settingspage/SettingsOpener.js';
import {
  MISSING_PANEL_WARNING,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_OPEN_ATTRIBUTE,
  SettingsButton,
  WAVES_REASON_ID,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE,
} from '../../../src/modules/settingspage/SettingsButton.js';
import { NEUTRAL_MARK } from '../../../src/modules/settingspage/SettingsButtonIcons.js';
import type { WavesService } from '../../../src/modules/settingspage/WavesBridge.js';
import type { WaveInfo } from '../../../src/modules/settingspage/bridge/WavesProtocol.js';
import { DomDocument, asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { RecordingToast, SilentSink } from '../../loader/fakes.js';
import { immediateFrames } from '../folders/fakes.js';
import { event } from '../pinned/fakes.js';
import type { FakeEvent } from '../pinned/fakes.js';

const ORIGIN = 'chrome-extension://abc';
const PANEL_BAR = '#panels #switch .toolbar-panel';
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const WAVES: readonly WaveInfo[] = [
  { id: 'still-water', name: 'Still water', italianName: "Specchio d'acqua", icon: '<svg data-wave="still-water"></svg>', preview: { before: [], after: [] } },
  { id: 'ripple', name: 'Ripple', italianName: 'Increspatura', icon: '<svg data-wave="ripple"></svg>', preview: { before: [], after: [] } },
];

class FakeWaves implements WavesService {
  public waves = WAVES;
  public listeners: Array<(current: string | null) => void> = [];
  #current: string | null;

  constructor(current: string | null) {
    this.#current = current;
  }

  public current(): string | null {
    return this.#current;
  }

  public needsConfirmation(): boolean {
    return false;
  }

  public choose(_id: string, _choice: { readonly confirmed: boolean }): Promise<void> {
    return Promise.resolve();
  }

  public onChange(listener: (current: string | null) => void): () => void {
    this.listeners.push(listener);
    return (): void => void (this.listeners = this.listeners.filter((known) => known !== listener));
  }

  public emit(current: string | null): void {
    this.#current = current;
    this.listeners.forEach((listener) => listener(current));
  }
}

class FakeOpener {
  public opens = 0;

  public open = (): Promise<void> => {
    this.opens += 1;
    return Promise.resolve();
  };
}

class FakeWatcher {
  public stops = 0;
  #onChange: (() => void) | null = null;

  public watch: SubtreeWatcher = (_target, onChange) => {
    this.#onChange = onChange;
    return (): void => void (this.stops += 1);
  };

  public trigger(): void {
    this.#onChange?.();
  }
}

interface Setup {
  document: DomDocument;
  panel: DomNode;
  sink: SilentSink;
  toast: RecordingToast;
  opener: FakeOpener;
  watcher: FakeWatcher;
  button: SettingsButton;
  start: () => boolean;
}

interface SetupOptions {
  service?: FakeWaves;
  catalog?: SelectorCatalog;
  opener?: Pick<SettingsOpener, 'open'>;
}

function setUp({ service, catalog, opener }: SetupOptions = {}): Setup {
  const document = new DomDocument();
  const panels = document.createElement('div');
  const column = document.createElement('div');
  const panel = document.createElement('div');
  column.append(panel);
  panels.append(column);
  const elementByName = new Map<string, DomNode>([[PANEL_BAR, panel]]);
  document.querySelector = ((selector: string): DomNode | null => elementByName.get(selector) ?? null) as typeof document.querySelector;
  document.parent.append(panels);
  const sink = new SilentSink();
  const toast = new RecordingToast();
  const recording = new FakeOpener();
  const watcher = new FakeWatcher();
  const host = document.createElement('div');
  const button = new SettingsButton({
    document: asDocument(document),
    selectors: catalog ?? new SelectorCatalog({ panelBar: PANEL_BAR, browser: '#browser' }, 'test'),
    opener: opener ?? recording,
    logger: new Logger('test', sink),
    waves: (): FakeWaves | undefined => service,
    popoverHost: (): HTMLElement => asElement(host),
    watch: watcher.watch,
    timing: immediateFrames,
  });
  return { document, panel, sink, toast, opener: recording, watcher, button, start: () => button.start() };
}

const containerOf = (panel: DomNode): DomNode | undefined => panel.children.find((child) => child.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE));
const buttonOf = (container: DomNode): DomNode => {
  const button = container.children.find((child) => child.hasAttribute(SETTINGS_OPEN_ATTRIBUTE));
  assert.ok(button);
  return button;
};
const iconOf = (container: DomNode): DomNode => {
  const icon = container.descendants().find((child) => child.hasAttribute(SETTINGS_ICON_ATTRIBUTE));
  assert.ok(icon);
  return icon;
};
const press = (node: DomNode, key: string): FakeEvent => {
  const keydown = event('keydown', { key, target: node });
  node.bubble(keydown as unknown as Event);
  return keydown;
};

test('adds one settings button to the panel bar', () => {
  const setup = setUp({ service: new FakeWaves('ripple') });
  assert.equal(setup.start(), true);
  const containers = setup.panel.children.filter((child) => child.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE));
  assert.equal(containers.length, 1);
  assert.equal(setup.panel.children.at(-1), containers[0]);
  assert.ok(containers[0]?.children.some((child) => child.hasAttribute(SETTINGS_CARET_ATTRIBUTE)));
  setup.button.stop();
});

test('puts the settings button back when Vivaldi replaces the panel bar', async () => {
  const setup = setUp({ service: new FakeWaves(null) });
  setup.start();
  const container = containerOf(setup.panel);
  assert.ok(container);
  const replacement = setup.document.createElement('div');
  const elementByName = new Map<string, DomNode>([[PANEL_BAR, replacement]]);
  setup.document.querySelector = ((selector: string): DomNode | null => elementByName.get(selector) ?? null) as typeof setup.document.querySelector;
  setup.watcher.trigger();
  await settle();
  assert.deepEqual(replacement.children, [container]);
  assert.equal(setup.panel.children.length, 0);
  setup.button.stop();
});

test('opens the page through the settings opener from a click', async () => {
  const setup = setUp({ service: new FakeWaves(null) });
  setup.start();
  const container = containerOf(setup.panel);
  assert.ok(container);
  buttonOf(container).click();
  await settle();
  assert.equal(setup.opener.opens, 1);
  setup.button.stop();
});

test('opens the page from the keyboard on enter and space', async () => {
  const setup = setUp({ service: new FakeWaves(null) });
  setup.start();
  const container = containerOf(setup.panel);
  assert.ok(container);
  const button = buttonOf(container);
  assert.equal(press(button, 'Enter').defaultPrevented, true);
  assert.equal(press(button, ' ').defaultPrevented, true);
  await settle();
  assert.equal(setup.opener.opens, 2);
  setup.button.stop();
});

test('reports a failed open with the existing notice', async () => {
  const setup = setUp({});
  const notices = new Notices(setup.toast);
  const opener = new SettingsOpener({ tabs: { available: false, create: (): Promise<never> => Promise.reject(new Error('no tab')) }, notices, logger: new Logger('test', setup.sink), origin: ORIGIN });
  const failing = setUp({ opener });
  failing.start();
  const container = containerOf(failing.panel);
  assert.ok(container);
  buttonOf(container).click();
  await settle();
  assert.deepEqual(setup.sink.lines.map(([level]) => level), ['warn']);
  assert.deepEqual(setup.toast.shown, [{ text: OPEN_FAILED_TEXT, kind: 'error' }]);
  failing.button.stop();
});

test('shows the icon of the current wave and the neutral mark without one', () => {
  const service = new FakeWaves('ripple');
  const setup = setUp({ service });
  setup.start();
  const container = containerOf(setup.panel);
  assert.ok(container);
  const icon = iconOf(container);
  assert.equal(icon.getAttribute(WAVE_ICON_ATTRIBUTE), 'ripple');
  assert.equal(Reflect.get(icon, 'innerHTML'), WAVES[1]?.icon);
  service.emit('still-water');
  assert.equal(icon.getAttribute(WAVE_ICON_ATTRIBUTE), 'still-water');
  assert.equal(Reflect.get(icon, 'innerHTML'), WAVES[0]?.icon);
  service.emit(null);
  assert.equal(icon.getAttribute(WAVE_ICON_ATTRIBUTE), NEUTRAL_WAVE);
  assert.equal(Reflect.get(icon, 'innerHTML'), NEUTRAL_MARK);
  setup.button.stop();
});

test('opens the page without the caret when the waves service is absent', async () => {
  const setup = setUp({});
  assert.equal(setup.start(), true);
  const container = containerOf(setup.panel);
  assert.ok(container);
  assert.equal(container.getAttribute(WAVES_STATE_ATTRIBUTE), 'unavailable');
  assert.equal(container.children.some((child) => child.hasAttribute(SETTINGS_CARET_ATTRIBUTE)), false);
  const reason = container.descendants().find((child) => child.getAttribute('id') === WAVES_REASON_ID);
  assert.ok(reason);
  assert.equal(reason.textContent, WAVES_UNAVAILABLE_TEXT);
  const button = buttonOf(container);
  assert.equal(button.getAttribute('aria-describedby'), WAVES_REASON_ID);
  button.click();
  await settle();
  assert.equal(setup.opener.opens, 1);
  assert.deepEqual(setup.sink.lines, []);
  assert.deepEqual(setup.toast.shown, []);
  setup.button.stop();
});

test('draws no settings button without the panel bar selector', () => {
  const setup = setUp({ catalog: new SelectorCatalog({ browser: '#browser' }, 'test') });
  assert.equal(setup.start(), false);
  assert.equal(setup.document.created.some((node) => node.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE)), false);
  assert.deepEqual(setup.sink.lines.map(([level]) => level), ['warn']);
  assert.equal(setup.sink.lines[0]?.[2], MISSING_PANEL_WARNING);
});
