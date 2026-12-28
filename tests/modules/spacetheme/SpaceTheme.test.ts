import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import type { MenuItem } from '../../../src/core/dom/ContextMenu.js';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import { SidebarColors } from '../../../src/shared/look/SidebarColors.js';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { SpaceColorStore } from '../../../src/shared/look/SpaceColorStore.js';
import { SpaceMenuItems } from '../../../src/shared/spaces/SpaceMenuItems.js';
import { FADE_ATTRIBUTE } from '../../../src/modules/spacetheme/ColorFade.js';
import { SpacePalette } from '../../../src/modules/spacetheme/SpacePalette.js';
import { SpaceTheme } from '../../../src/modules/spacetheme/SpaceTheme.js';
import { PANEL_ATTRIBUTE } from '../../../src/modules/spacetheme/ThemePanel.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { MemoryStorage, silentLogger } from '../reopen/fakes.js';
import { BLUE, DARK_CLASS, DARK_SELECTOR, Frames, LOOK, Observers, PINK, ThemeDocument } from './fakes.js';

const SELECTORS: Record<string, string> = { browser: '#browser', tabBar: '#tabs', themeDark: DARK_SELECTOR };

class FakeActive {
  public current: string | null = '7';
  public listeners = new Set<() => void>();

  public async start(): Promise<void> {}

  public onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return (): void => void this.listeners.delete(listener);
  }

  public show(workspace: string | null): void {
    this.current = workspace;
    [...this.listeners].forEach((listener) => listener());
  }
}

interface Setup {
  document: ThemeDocument;
  active: FakeActive;
  store: SpaceColorStore;
  frames: Frames;
  observers: Observers;
  module: SpaceTheme;
  shown: () => string | undefined;
  menu: () => MenuItem[];
  marked: (attribute: string) => DomNode[];
}

async function setUp(context: TestContext, colors: Record<string, SpaceColor> = {}, look = true): Promise<Setup> {
  const observers = new Observers();
  context.after(() => observers.uninstall());
  const document = new ThemeDocument();
  const storage = new MemoryStorage();
  const logger = silentLogger();
  const store = SpaceColorStore.of(storage, logger);
  Object.entries(colors).forEach(([workspace, color]) => void store.set(workspace, color));
  const active = new FakeActive();
  const frames = new Frames();
  const module = new SpaceTheme(frames.timing);
  SidebarColors.of(asDocument(document), asElement(document.browser)).setBase(LOOK);
  await module.start({
    document: asDocument(document),
    selectors: { get: (name: string): string => SELECTORS[name] ?? assert.fail(name) },
    storage,
    logger,
    tabs: { available: true },
    activeWorkspace: active,
    modules: { 'sidebar-look': { enabled: look } },
  } as unknown as ModuleContext);
  return {
    document,
    active,
    store,
    frames,
    observers,
    module,
    shown: () => document.browser.properties.get('--vivarcdi-space'),
    menu: () => SpaceMenuItems.of(document).items(),
    marked: (attribute) => document.browser.descendants().filter((node) => node.hasAttribute(attribute)),
  };
}

const spaceOf = (color: SpaceColor, dark = false): string => SpacePalette.from(color, dark).space;
const openPanel = ({ menu }: Setup): void => {
  const [item] = menu();
  assert.ok(item !== undefined && 'run' in item);
  assert.equal(item.label, 'Edit Theme Color…');
  item.run();
};

test('a workspace without a color shows the chosen palette', async (context) => {
  const { active, shown, document } = await setUp(context, { '7': BLUE });
  assert.equal(shown(), spaceOf(BLUE));
  active.show('8');
  assert.equal(shown(), LOOK.space);
  assert.equal(document.browser.getAttribute('data-vivarcdi-palette'), LOOK.name);
});

test('each workspace shows its color in the call that reports the change, with a fade', async (context) => {
  const { active, shown, marked } = await setUp(context, { '7': BLUE, '8': PINK, '9': PINK });
  assert.deepEqual(marked(FADE_ATTRIBUTE), []);
  active.show('8');
  assert.equal(shown(), spaceOf(PINK));
  const [layer] = marked(FADE_ATTRIBUTE);
  assert.equal(layer?.properties.get('--vivarcdi-space'), spaceOf(BLUE));
  active.show('9');
  assert.deepEqual(marked(FADE_ATTRIBUTE), [layer]);
});

test('disabled module changes nothing', async (context) => {
  assert.equal(SpaceTheme.id, 'space-theme');
  const { document, shown, menu, active, observers } = await setUp(context, { '7': BLUE }, false);
  assert.equal(shown(), LOOK.space);
  assert.deepEqual(menu(), []);
  assert.equal(active.listeners.size, 0);
  assert.equal(observers.callbacks.size, 1);
  assert.deepEqual(document.browser.children, []);
});

test('stopping shows the look again, takes everything away and keeps the colors', async (context) => {
  const setup = await setUp(context, { '7': BLUE });
  openPanel(setup);
  setup.module.stop();
  assert.equal(setup.shown(), LOOK.space);
  assert.deepEqual([setup.menu(), setup.document.browser.children], [[], []]);
  assert.equal(setup.active.listeners.size, 0);
  assert.deepEqual(setup.store.get('7'), BLUE);
  await setup.store.set('7', PINK);
  assert.equal(setup.shown(), LOOK.space);
});

test('applies a color that arrives from another computer', async (context) => {
  const setup = await setUp(context, { '7': BLUE });
  await setup.store.set('8', PINK, { fromSync: true });
  assert.equal(setup.shown(), spaceOf(BLUE));
  openPanel(setup);
  await setup.store.set('7', PINK, { fromSync: true });
  assert.equal(setup.shown(), spaceOf(PINK));
  assert.deepEqual(setup.marked(PANEL_ATTRIBUTE), []);
  await setup.store.clear('7', { fromSync: true });
  assert.equal(setup.shown(), LOOK.space);
});

test('automatic mode follows the theme in use', async (context) => {
  const auto: SpaceColor = { ...BLUE, scheme: 'auto' };
  const { document, observers, frames, active, shown } = await setUp(context, { '7': auto, '8': BLUE });
  assert.equal(shown(), spaceOf(auto, false));
  const toDark = (dark: boolean): void => {
    document.browser.className = dark ? DARK_CLASS : '';
    observers.report();
    frames.run();
  };
  toDark(true);
  assert.equal(shown(), spaceOf(auto, true));
  assert.notEqual(spaceOf(auto, true), spaceOf(auto, false));
  active.show('8');
  assert.equal(shown(), spaceOf(BLUE, false));
  toDark(false);
  assert.equal(shown(), spaceOf(BLUE, false));
});

test('the panel edits the workspace on screen, also outside any workspace, and closes when it changes', async (context) => {
  const setup = await setUp(context);
  setup.active.show(null);
  openPanel(setup);
  openPanel(setup);
  assert.equal(setup.marked(PANEL_ATTRIBUTE).length, 1);
  setup.marked('data-vivarcdi-theme-preset').find((node) => node.getAttribute('data-vivarcdi-theme-preset') === 'Blue')?.click();
  const chosen = setup.store.get(null);
  assert.ok(chosen !== undefined);
  assert.equal(setup.shown(), spaceOf(chosen));
  setup.active.show('7');
  assert.deepEqual(setup.marked(PANEL_ATTRIBUTE), []);
  assert.equal(setup.shown(), LOOK.space);
  assert.equal(setup.store.get('7'), undefined);
});

test('a drag shows the color before it is stored, and a change of theme keeps it', async (context) => {
  const setup = await setUp(context, { '7': { ...BLUE, scheme: 'auto' } });
  openPanel(setup);
  const [handle] = setup.marked('data-vivarcdi-theme-handle');
  handle?.bubble({ type: 'keydown', key: 'ArrowLeft', shiftKey: true, target: handle, preventDefault: () => undefined, stopPropagation: () => undefined } as unknown as Event);
  setup.frames.run();
  const moved: SpaceColor = { ...BLUE, scheme: 'auto', handles: [{ x: 0.5, y: 0 }] };
  assert.equal(setup.shown(), spaceOf(moved));
  assert.deepEqual(setup.store.get('7')?.handles, BLUE.handles);
  setup.document.browser.className = DARK_CLASS;
  setup.observers.report();
  setup.frames.run();
  assert.equal(setup.shown(), spaceOf(moved, true));
});

test('a color with the flat palette of the look keeps a gradient for the frame', async (context) => {
  const { document } = await setUp(context, { '7': { ...BLUE, preset: 'arcdarkpure' } });
  const { space } = Palettes.byName('arcdarkpure');
  assert.equal(document.browser.properties.get('--vivarcdi-gradient'), `linear-gradient(180deg, ${space}, ${space})`);
});
