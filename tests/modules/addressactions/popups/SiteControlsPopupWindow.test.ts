import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SiteControlsAction } from '../../../../src/modules/addressactions/SiteControlsAction.js';
import { POPUP_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { POPUP_CLOSE_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupCloseButton.js';
import { SiteControlsPopupWindow } from '../../../../src/modules/addressactions/popups/SiteControlsPopupWindow.js';
import type { PanelView } from '../../../../src/modules/addressactions/popups/SiteControlsPopupWindow.js';
import { handle, PanelNode, PanelScene } from '../panel/fakes.js';
import { ManualTimers } from '../../copyurl/fakes.js';

class FakeView implements PanelView {
  public starts = 0;
  public stops = 0;
  public first: PanelNode;
  public node: PanelNode;

  constructor(
    scene: PanelScene,
    public readonly close: () => void,
  ) {
    this.node = scene.document.createElement('div');
    this.first = scene.document.createElement('button');
    this.node.append(this.first);
  }

  public get element(): HTMLElement {
    return handle(this.node);
  }

  public start(): void {
    this.starts += 1;
  }

  public stop(): void {
    this.stops += 1;
  }

  public inner = 0;

  public dismissInner(): boolean {
    if (this.inner === 0) return false;
    this.inner -= 1;
    return true;
  }

  public focusFirst(): void {
    this.first.focus();
  }

  public focusPanel(): void {
    this.node.focus();
  }
}

interface Built {
  scene: PanelScene;
  window: SiteControlsPopupWindow;
  views: FakeView[];
  anchors: HTMLElement[];
  tabListeners: Set<() => void>;
  anchor: HTMLElement;
  timers: ManualTimers;
}

function built(): Built {
  const scene = new PanelScene();
  const views: FakeView[] = [];
  const anchors: HTMLElement[] = [];
  const tabListeners = new Set<() => void>();
  const timers = new ManualTimers();
  scene.anchor.setRect(100, 40, 24, 24);
  const window = new SiteControlsPopupWindow({ ...scene.dependencies(), timers }, {
    create: (close, anchor): PanelView => {
      const view = new FakeView(scene, close);
      views.push(view);
      anchors.push(anchor);
      return view;
    },
    onTabActivated: (listener): (() => void) => {
      tabListeners.add(listener);
      return () => tabListeners.delete(listener);
    },
  });
  return { scene, window, views, anchors, tabListeners, anchor: handle(scene.anchor), timers };
}

type Closing = (setup: Built) => unknown;

const panelsOf = ({ scene, views }: Built): number =>
  views.filter((view) => (scene.root.children as unknown[]).includes(view.node)).length;

function leftNothing(setup: Built): void {
  assert.equal(setup.window.isOpen(), false);
  assert.equal(panelsOf(setup), 0);
  assert.equal(setup.tabListeners.size, 0);
  assert.equal(setup.scene.listeners(), 0);
  assert.equal(setup.views.at(-1)?.stops, 1);
}

test('site controls button toggles the site controls panel', () => {
  const setup = built();
  const action = new SiteControlsAction(() => handle(setup.scene.anchor), setup.window);
  action.run(setup.anchor);
  const view = setup.views[0];
  assert.ok(view);
  assert.equal(setup.window.isOpen(), true);
  assert.equal(view.node.parent, setup.scene.root);
  assert.equal(view.node.getAttribute(POPUP_ATTRIBUTE), 'controls');
  assert.deepEqual(setup.anchors, [setup.anchor]);
  assert.equal(view.node.properties.get('--vivarcdi-popup-top'), '68px');
  assert.equal(view.node.properties.get('--vivarcdi-popup-left'), '100px');
  assert.equal(view.starts, 1);
  assert.equal(setup.scene.document.activeElement, view.node);
  assert.equal(setup.scene.root.querySelector(`[${POPUP_CLOSE_ATTRIBUTE}]`), null);
  setup.scene.document.press(setup.scene.anchor);
  action.run(setup.anchor);
  leftNothing(setup);
  assert.equal(setup.views.length, 1);
});

const secondClick: Closing = (setup): void => {
  setup.scene.document.press(setup.scene.anchor);
  setup.window.toggle(setup.anchor);
};

const RETURNING: Array<[string, Closing]> = [
  ['escape', (setup): unknown => setup.scene.document.key('Escape')],
  ['second click', secondClick],
];

const LEAVING: Array<[string, Closing]> = [
  ['outside press', (setup): void => setup.scene.document.press(new PanelNode())],
  ['tab change', (setup): void => setup.tabListeners.forEach((listener) => listener())],
  ['page action or run', (setup): void => setup.views[0]?.close()],
  ['another popup window', (setup): void => setup.scene.window().open(setup.anchor)],
  ['stop of the module', (setup): void => setup.window.stop()],
];

function closedAndGone(setup: Built, name: string): void {
  assert.equal(setup.window.isOpen(), false, name);
  assert.equal(panelsOf(setup), 0, name);
  assert.equal(setup.tabListeners.size, 0, name);
}

test('site controls panel closes and returns the focus', () => {
  for (const [name, close] of [...RETURNING, ...LEAVING]) {
    const setup = built();
    setup.window.toggle(setup.anchor, true);
    assert.equal(setup.scene.document.activeElement, setup.views[0]?.first, name);
    const elsewhere = setup.scene.document.createElement('input');
    elsewhere.focus();
    close(setup);
    const returns = RETURNING.some(([other]) => other === name);
    assert.equal(setup.scene.document.activeElement, returns ? setup.scene.anchor : elsewhere, name);
    closedAndGone(setup, name);
  }
});

test('site controls panel returns the focus without scrolling the sidebar', () => {
  const setup = built();
  setup.window.toggle(setup.anchor, true);
  setup.scene.document.key('Escape');
  assert.equal(setup.scene.document.activeElement, setup.scene.anchor);
  assert.deepEqual(setup.scene.anchor.focusOptions, { preventScroll: true });
});

test('a panel opened with the mouse leaves no focus on the button', () => {
  for (const [name, close] of [...RETURNING, ...LEAVING]) {
    for (const onButton of [false, true]) {
      const setup = built();
      setup.window.toggle(setup.anchor);
      assert.equal(setup.scene.document.activeElement, setup.views[0]?.node, name);
      const elsewhere = setup.scene.document.createElement('input');
      const focused = onButton ? setup.scene.anchor : elsewhere;
      focused.focus();
      close(setup);
      assert.equal(setup.scene.document.activeElement, onButton ? null : elsewhere, name);
      closedAndGone(setup, name);
    }
  }
});

test('the keyboard opening of one panel does not carry over to the next', () => {
  const setup = built();
  setup.window.toggle(setup.anchor, true);
  setup.window.close();
  setup.window.toggle(setup.anchor);
  setup.scene.document.key('Escape');
  assert.notEqual(setup.scene.document.activeElement, setup.scene.anchor);
});

test('escape stops at the panel and other keys pass', () => {
  const setup = built();
  setup.window.open(setup.anchor);
  const other = setup.scene.document.key('Enter');
  assert.deepEqual(other, { prevented: false, stopped: false });
  assert.equal(setup.window.isOpen(), true);
  const escape = setup.scene.document.key('Escape');
  assert.deepEqual(escape, { prevented: true, stopped: true });
  leftNothing(setup);
});

test('escape closes the inner box first', () => {
  const setup = built();
  setup.window.toggle(setup.anchor, true);
  const view = setup.views[0];
  assert.ok(view);
  view.inner = 1;
  assert.deepEqual(setup.scene.document.key('Escape'), { prevented: true, stopped: true });
  assert.equal(setup.window.isOpen(), true);
  assert.equal(view.stops, 0);
  setup.scene.document.key('Escape');
  leftNothing(setup);
  assert.equal(setup.scene.document.activeElement, setup.scene.anchor);
});

test('the focus the page takes after Escape returns to the opener', () => {
  const setup = built();
  setup.window.toggle(setup.anchor, true);
  const view = setup.views[0];
  assert.ok(view);
  view.inner = 1;
  setup.scene.document.key('Escape');
  assert.equal(setup.window.isOpen(), true);
  const page = new PanelNode('WEBVIEW', setup.scene.document);
  setup.scene.document.activeElement = page;
  setup.scene.document.defaultView.fire('blur');
  setup.timers.fire();
  assert.equal(setup.window.isOpen(), true);
  assert.equal(panelsOf(setup), 1);
  assert.equal(setup.scene.document.activeElement, view.first);
  setup.scene.document.activeElement = page;
  setup.scene.document.defaultView.fire('blur');
  setup.timers.fire();
  leftNothing(setup);
});

test('focus does not return to a button that left the page', () => {
  const setup = built();
  setup.window.toggle(setup.anchor, true);
  setup.scene.anchor.remove();
  setup.scene.document.activeElement = null;
  setup.scene.document.key('Escape');
  assert.equal(setup.scene.document.activeElement, null);
});

test('a panel that was closed cannot close the next one', () => {
  const setup = built();
  setup.window.open(setup.anchor);
  setup.window.close();
  setup.window.open(setup.anchor);
  setup.views[0]?.close();
  assert.equal(setup.window.isOpen(), true);
  setup.views[1]?.close();
  assert.equal(setup.window.isOpen(), false);
});
