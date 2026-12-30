import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADDRESS_EDIT_INFO_ATTRIBUTE,
} from '../../../../src/modules/addressactions/popups/AddressEditInfoButton.js';
import { ADDRESS_EDIT_SEARCH_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/AddressEditSearchIcon.js';
import { AddressIcons } from '../../../../src/modules/addressactions/AddressIcons.js';
import { AddressEditPopupWindow } from '../../../../src/modules/addressactions/popups/AddressEditPopupWindow.js';
import type { AddressEditParts } from '../../../../src/modules/addressactions/popups/AddressEditPopupWindow.js';
import { POPUP_ATTRIBUTE, PopupWindow } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { PointerFakes } from '../fakes.js';
import { ManualTimers } from '../../copyurl/fakes.js';
import { PanelElement, PanelInput, PopupElement, PopupScene } from './fakes.js';

const DROPDOWN = '.OmniDropdown';
const FIELD = { left: 47, top: 134, width: 231, height: 30 };
const TOOLBAR = { left: 47, top: 54, width: 237, height: 116 };
const VIEWPORT = { clientWidth: 1440, clientHeight: 825 };

class FakePage extends PopupElement {
  public focused = 0;

  public override focus(): void {
    this.focused += 1;
  }
}

class FakeSite {
  public opened: HTMLElement[] = [];

  public open(anchor: HTMLElement): void {
    this.opened.push(anchor);
  }
}

class DropdownItem extends PopupElement {
  public closest(selector: string): PopupElement | null {
    return selector === DROPDOWN ? this : null;
  }
}

interface Options {
  withSite?: boolean;
  missingInput?: boolean;
  missingToolbar?: boolean;
  navigation?: PopupElement;
}

interface Harness {
  scene: PopupScene;
  window: AddressEditPopupWindow;
  field: PanelElement;
  input: PanelInput;
  toolbar: PanelElement;
  page: FakePage;
  site: FakeSite | null;
  timers: ManualTimers;
  open: () => void;
}

function built({ withSite = true, missingInput = false, missingToolbar = false, navigation }: Options = {}): Harness {
  const scene = new PopupScene();
  const field = new PanelElement('div');
  field.setRect(FIELD.left, FIELD.top, FIELD.width, FIELD.height);
  const input = new PanelInput('input');
  const toolbar = new PanelElement('div');
  toolbar.setRect(TOOLBAR.left, TOOLBAR.top, TOOLBAR.width, TOOLBAR.height);
  const page = new FakePage('WEBVIEW');
  const site = withSite ? new FakeSite() : null;
  new PopupElement('div').append(field);
  Object.assign(scene.document, { documentElement: VIEWPORT, activeElement: null });
  const parts: AddressEditParts = {
    field: (): HTMLElement | null => field as unknown as HTMLElement,
    input: (): HTMLInputElement | null => (missingInput ? null : (input as unknown as HTMLInputElement)),
    toolbar: (): HTMLElement | null => (missingToolbar ? null : (toolbar as unknown as HTMLElement)),
    page: (): HTMLElement | null => page as unknown as HTMLElement,
    site,
    dropdown: DROPDOWN,
    ...(navigation === undefined ? {} : { navigation: (): HTMLElement | null => navigation as unknown as HTMLElement }),
  };
  const timers = new ManualTimers();
  const window = new AddressEditPopupWindow({ ...scene.dependencies(), timers }, parts);
  return { scene, window, field, input, toolbar, page, site, timers, open: (): void => window.open(field as unknown as HTMLElement) };
}

function readGet<Value>(type: object, name: string): Value {
  const descriptor = Object.getOwnPropertyDescriptor(type, name);
  assert.equal(typeof descriptor?.get, 'function');
  return (descriptor?.get as () => Value).call(null);
}

function pressKey(scene: PopupScene, key: string): { prevented: number } {
  const state = { prevented: 0 };
  const event = { key, preventDefault: (): void => { state.prevented += 1; } } as unknown as Event;
  [...(scene.document.listeners.get('keydown') ?? [])].forEach((listener) => listener(event));
  return state;
}

function nativePresses(scene: PopupScene): string[] {
  const seen: string[] = [];
  Object.assign(scene.document.body, {
    dispatchEvent: (event: Event): boolean => seen.push(`${event.type}${event.bubbles ? ' bubbling' : ''}`) > 0,
  });
  return seen;
}

function releaseKey(scene: PopupScene, key: string): void {
  const event = { key } as unknown as Event;
  [...(scene.document.listeners.get('keyup') ?? [])].forEach((listener) => listener(event));
}

const hasInfo = (field: PanelElement): boolean =>
  field.children.some((child) => child.hasAttribute(ADDRESS_EDIT_INFO_ATTRIBUTE));

test('address edit popup window extends popup window and implements every hook', () => {
  const { window } = built();
  assert.ok(window instanceof PopupWindow);
  assert.ok(Object.create(AddressEditPopupWindow.prototype) instanceof PopupWindow);
  const hooks = ['reveal', 'find', 'createPlacer', 'dismiss', 'releaseContent'];
  hooks.forEach((name) => assert.equal(Object.hasOwn(AddressEditPopupWindow.prototype, name), true));
  assert.equal(readGet<boolean>(PopupWindow.prototype, 'closeControl'), true);
  assert.equal(readGet<string>(AddressEditPopupWindow.prototype, 'kind'), 'address');
  assert.equal(readGet<boolean>(AddressEditPopupWindow.prototype, 'closeControl'), false);
  assert.equal(window.isOpen(), false);
});

test('address edit popup selects the whole url on open', () => {
  const { window, field, input, open } = built();
  input.onFocus = (): void => field.setRect(FIELD.left, FIELD.top, 348, FIELD.height);
  open();
  assert.equal(input.focused, 1);
  assert.equal(input.selected, 1);
  assert.equal(field.properties.get('width'), '560px');
  assert.equal(window.isOpen(), true);
  window.close();
});

test('address edit popup clears the navigation row', () => {
  const navigation = new PopupElement('div');
  navigation.rect = { left: 7, top: 104.5, right: 355, bottom: 141.5 };
  const { window, field, open } = built({ navigation });
  const box = field.getBoundingClientRect.bind(field);
  field.getBoundingClientRect = (): { top: number; right: number; bottom: number; left: number; width: number; height: number } => {
    const rect = box();
    const top = Number.parseFloat(field.properties.get('top') ?? '');
    return { ...rect, top: Number.isFinite(top) ? top : rect.top };
  };
  open();
  assert.equal(field.properties.get('top'), '145.5px');
  window.close();
});

test('address edit popup focuses the field without scrolling the sidebar', () => {
  const { window, input, open } = built();
  open();
  assert.deepEqual(input.focusOptions, { preventScroll: true });
  window.close();
});

test('address edit popup shows the top row and highlights the first suggestion', () => {
  const { window, field, site, open } = built();
  open();
  assert.equal(field.getAttribute(POPUP_ATTRIBUTE), 'address');
  const info = field.children.find((child) => child.hasAttribute(ADDRESS_EDIT_INFO_ATTRIBUTE));
  assert.ok(info);
  assert.equal(info.getAttribute('type'), 'button');
  assert.equal(info.getAttribute('aria-label'), 'Site information');
  assert.equal(info.getAttribute('title'), 'Site information');
  let prevented = 0;
  info.dispatch('mousedown', { preventDefault: (): void => { prevented += 1; } });
  assert.equal(prevented, 1);
  info.dispatch('click');
  assert.equal(site?.opened.length, 1);
  assert.equal(site?.opened[0], field as unknown as HTMLElement);
  window.close();
});

test('address edit popup draws the search icon and removes it on close', () => {
  for (const withSite of [true, false]) {
    const { window, field, open } = built({ withSite });
    const icons = (): PanelElement[] => field.children.filter((child) => child.hasAttribute(ADDRESS_EDIT_SEARCH_ATTRIBUTE)) as PanelElement[];
    open();
    const [icon] = icons();
    assert.equal(icons().length, 1);
    assert.equal(icon?.tagName, 'span');
    assert.equal(icon?.getAttribute('aria-hidden'), 'true');
    assert.equal((icon as unknown as { innerHTML: string }).innerHTML, AddressIcons.search);
    assert.match(AddressIcons.search, /<path d="M7 2\.8a4\.2 4\.2 0 1 0 0 8\.4a4\.2 4\.2 0 1 0 0-8\.4z"\/><path d="M10\.2 10\.2 14 14"\/>/);
    window.close();
    assert.equal(icons().length, 0);
  }
});

test('address edit popup closes on outside press, escape and a second window', () => {
  const { scene, window, page, timers, open } = built();
  open();
  scene.document.press(new PopupElement());
  assert.equal(window.isOpen(), false);
  open();
  pressKey(scene, 'Escape');
  timers.fire();
  assert.equal(window.isOpen(), false);
  assert.equal(page.focused, 1);
  open();
  const other = scene.window('extension');
  other.open(scene.anchorHandle());
  assert.equal(window.isOpen(), false);
  other.close();
});

test('address edit popup hands the chosen address to vivaldi and closes', async () => {
  const { scene, window, field, open } = built();
  open();
  const enter = pressKey(scene, 'Enter');
  assert.equal(enter.prevented, 0);
  assert.equal(window.isOpen(), true);
  releaseKey(scene, 'Enter');
  await Promise.resolve();
  assert.equal(window.isOpen(), false);
  open();
  let prevented = 0;
  field.dispatch('click', { target: new DropdownItem(), preventDefault: (): void => { prevented += 1; } });
  assert.equal(prevented, 0);
  assert.equal(window.isOpen(), false);
  open();
  field.dispatch('click', { target: field });
  assert.equal(window.isOpen(), true);
  window.close();
});

test("address edit popup closes vivaldi's list unless a suggestion was chosen or submitted", async (context) => {
  const pointer = new PointerFakes();
  pointer.install();
  context.after(() => pointer.restore());
  const { scene, window, field, open } = built();
  const presses = nativePresses(scene);
  open();
  window.close();
  assert.deepEqual(presses, []);
  const list = new DropdownItem();
  Object.assign(field, { querySelector: (selector: string): PopupElement | null => list.closest(selector) });
  open();
  window.close();
  assert.deepEqual(presses, ['mousedown bubbling']);
  open();
  field.dispatch('click', { target: new DropdownItem() });
  assert.equal(window.isOpen(), false);
  open();
  releaseKey(scene, 'Enter');
  await Promise.resolve();
  assert.equal(window.isOpen(), false);
  assert.equal(presses.length, 1);
  open();
  pressKey(scene, 'Tab');
  assert.equal(presses.length, 2);
});

function vivaldiEscapes(scene: PopupScene, input: PanelInput, mainBar: PopupElement): string[] {
  const seen: string[] = [];
  Object.assign(input, {
    dispatchEvent: (event: KeyboardEvent): boolean => {
      seen.push(`${event.type} ${event.key}${event.bubbles ? ' bubbling' : ''}`);
      let reached = true;
      const focusin = { target: mainBar, stopImmediatePropagation: (): void => { reached = false; } } as unknown as Event;
      [...(scene.document.listeners.get('focusin') ?? [])].forEach((listener) => listener(focusin));
      seen.push(reached ? 'focus seen' : 'focus hidden');
      Object.assign(scene.document, { activeElement: mainBar });
      return true;
    },
  });
  return seen;
}

test('address edit popup gives the typed text back to vivaldi when it closes', async (context) => {
  const pointer = new PointerFakes();
  pointer.install();
  context.after(() => pointer.restore());
  const { scene, window, field, input, page, open } = built();
  const seen = vivaldiEscapes(scene, input, new PanelInput('input'));
  open();
  window.close();
  await Promise.resolve();
  assert.deepEqual(seen, []);
  open();
  input.dispatch('input');
  Object.assign(scene.document, { activeElement: page });
  window.close();
  await Promise.resolve();
  assert.deepEqual(seen, ['keydown Escape bubbling', 'focus hidden']);
  assert.equal(page.focused, 1);
  assert.equal(scene.listeners(), 0);
  open();
  input.dispatch('input');
  Object.assign(scene.document, { activeElement: scene.document.body });
  const { focused, blurred } = input;
  window.close();
  await Promise.resolve();
  assert.equal(seen.length, 4);
  assert.deepEqual([input.focused, input.blurred], [focused + 1, blurred + 1]);
  open();
  input.dispatch('input');
  field.dispatch('click', { target: new DropdownItem() });
  await Promise.resolve();
  assert.equal(window.isOpen(), false);
  assert.equal(seen.length, 4);
  open();
  window.close();
  await Promise.resolve();
  assert.equal(seen.length, 4);
});

test('address edit popup info icon waits for the typed text to leave', async (context) => {
  const pointer = new PointerFakes();
  pointer.install();
  context.after(() => pointer.restore());
  const { scene, window, field, input, site, open } = built();
  const seen = vivaldiEscapes(scene, input, new PanelInput('input'));
  const press = (): void => field.children.find((child) => child.hasAttribute(ADDRESS_EDIT_INFO_ATTRIBUTE))?.dispatch('click');
  open();
  press();
  assert.equal(site?.opened.length, 1);
  window.close();
  open();
  input.dispatch('input');
  press();
  assert.equal(window.isOpen(), false);
  assert.equal(site?.opened.length, 1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(seen.length, 2);
  assert.equal(site?.opened.length, 2);
});

test('address edit popup close leaves nothing behind', () => {
  const { scene, window, field, input, toolbar, open } = built();
  field.style.setProperty('top', '1px', 'important');
  open();
  assert.equal(field.getAttribute(POPUP_ATTRIBUTE), 'address');
  assert.equal(hasInfo(field), true);
  Object.assign(scene.document, { activeElement: input });
  window.close();
  assert.equal(window.isOpen(), false);
  assert.equal(input.blurred, 1);
  assert.deepEqual([...field.attributes.keys()], []);
  assert.deepEqual([...field.properties.keys()], ['top']);
  assert.equal(field.properties.get('top'), '1px');
  assert.equal(field.priorities.get('top'), 'important');
  assert.deepEqual([...toolbar.properties.keys()], []);
  assert.deepEqual([...input.properties.keys()], []);
  assert.equal(hasInfo(field), false);
  assert.equal(scene.document.listeners.get('keydown')?.size ?? 0, 0);
  assert.equal(field.listeners.get('click')?.size ?? 0, 0);
  assert.equal(scene.document.defaultView.count('blur'), 0);
  assert.equal(scene.listeners(), 0);
  assert.equal(scene.frames.pending, 0);
  open();
  assert.equal(field.getAttribute(POPUP_ATTRIBUTE), 'address');
  assert.equal(hasInfo(field), true);
  window.close();
  assert.equal(hasInfo(field), false);
});

test('address edit popup keyboard enter arrows and escape', async () => {
  const { scene, window, page, timers, open } = built();
  open();
  for (const key of ['ArrowDown', 'ArrowUp']) {
    const state = pressKey(scene, key);
    assert.equal(state.prevented, 0);
    assert.equal(window.isOpen(), true);
  }
  const enter = pressKey(scene, 'Enter');
  assert.equal(enter.prevented, 0);
  assert.equal(window.isOpen(), true);
  releaseKey(scene, 'Enter');
  await Promise.resolve();
  assert.equal(window.isOpen(), false);
  open();
  const escape = pressKey(scene, 'Escape');
  assert.equal(escape.prevented, 0);
  assert.equal(window.isOpen(), true);
  assert.equal(page.focused, 0);
  assert.ok([...timers.pending.values()].some(({ delayMs }) => delayMs === 0));
  timers.fire();
  assert.equal(window.isOpen(), false);
  assert.equal(page.focused, 1);
  open();
  pressKey(scene, 'Escape');
  window.close();
  open();
  timers.fire();
  assert.equal(window.isOpen(), true);
  assert.equal(page.focused, 1);
  window.close();
  open();
  const tab = pressKey(scene, 'Tab');
  assert.equal(tab.prevented, 0);
  assert.equal(window.isOpen(), false);
});

test('address edit popup failure logs and falls back to the native field', () => {
  const missingInput = built({ missingInput: true });
  missingInput.open();
  assert.equal(missingInput.window.isOpen(), false);
  assert.equal(missingInput.scene.logger.errors.length, 1);
  assert.equal(missingInput.input.focused, 0);
  assert.deepEqual([...missingInput.field.properties.keys()], []);
  assert.equal(missingInput.scene.listeners(), 0);

  const missingToolbar = built({ missingToolbar: true });
  missingToolbar.open();
  assert.equal(missingToolbar.window.isOpen(), false);
  assert.equal(missingToolbar.scene.logger.errors.length, 1);
  assert.deepEqual([...missingToolbar.field.properties.keys()], []);
  assert.deepEqual([...missingToolbar.field.attributes.keys()], []);
  assert.equal(hasInfo(missingToolbar.field), false);
  assert.equal(missingToolbar.scene.listeners(), 0);
});
