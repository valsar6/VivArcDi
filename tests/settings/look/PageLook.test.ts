import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { WindowColors } from '../../../src/modules/settingspage/bridge/WindowColorsProtocol.js';
import { COLORED_ATTRIBUTE, COLORS_WAIT_MS, PageLook } from '../../../src/settings/look/PageLook.js';
import { NEUTRAL_COLORS } from '../../../src/settings/look/PageColors.js';
import type { WindowColorsApi } from '../../../src/settings/WindowColorsClient.js';
import { DomDocument, DomNode, asElement } from '../../core/dom.js';
import { SilentSink } from '../../loader/fakes.js';
import { settle } from '../support.js';

const PINK: WindowColors = { space: '#ead0dd', ink: '#212121', gradient: '', highlight: '#a35fc0' };
const DARK: WindowColors = { space: '#501d3c', ink: '#f2f2f2', gradient: '', highlight: '#b46ad0' };

class FakeWindow implements WindowColorsApi {
  public answer: (colors: WindowColors) => void = () => undefined;
  public refuse: (error: Error) => void = () => undefined;
  public push: (colors: WindowColors) => void = () => undefined;

  public read = (): Promise<WindowColors> =>
    new Promise((resolve, reject) => {
      this.answer = resolve;
      this.refuse = reject;
    });

  public onChange = (listener: (colors: WindowColors) => void): (() => void) => {
    this.push = listener;
    return (): void => undefined;
  };
}

interface Setup {
  root: DomNode;
  window: FakeWindow;
  sink: SilentSink;
  look: PageLook;
  waits: number[];
  expire: () => void;
}

function setUp(prefersDark = false): Setup {
  const root = new DomNode('html', new DomDocument());
  const sink = new SilentSink();
  const waits: number[] = [];
  let run: (() => void) | null = null;
  const look = new PageLook({
    root: asElement(root),
    prefersDark: (): boolean => prefersDark,
    logger: new Logger('test', sink),
    timers: {
      set: (callback, delay): number => {
        run = callback;
        return waits.push(delay);
      },
      clear: (): void => void (run = null),
    },
  });
  return { root, window: new FakeWindow(), sink, look, waits, expire: (): void => run?.() };
}

const ground = (root: DomNode): string | undefined => root.properties.get('--page-ground');

test('uses the neutral colors when the window does not answer', async () => {
  for (const [prefersDark, neutral] of [[false, NEUTRAL_COLORS.light], [true, NEUTRAL_COLORS.dark]] as const) {
    const { root, window, look, waits, expire } = setUp(prefersDark);
    look.start(window);
    window.refuse(new Error('no answer'));
    await settle();
    assert.deepEqual(waits, [COLORS_WAIT_MS]);
    expire();
    assert.equal(ground(root), neutral.space);
    assert.equal(root.getAttribute(COLORED_ATTRIBUTE), prefersDark ? 'dark' : 'light');
    window.push(PINK);
    assert.equal(ground(root), PINK.space);
  }
});

test('shows no other colors while it waits for the window', async () => {
  const { root, window, look, expire } = setUp(true);
  look.start(window);
  await settle();
  assert.equal(root.properties.size, 0);
  assert.equal(root.hasAttribute(COLORED_ATTRIBUTE), false);
  window.answer(PINK);
  await settle();
  assert.equal(ground(root), PINK.space);
  expire();
  assert.equal(ground(root), PINK.space);
});

test('follows the window when its colors change', async () => {
  const { root, window, look } = setUp();
  look.start(window);
  window.answer(PINK);
  await settle();
  assert.equal(root.properties.get('color-scheme'), 'light');
  window.push(DARK);
  assert.equal(ground(root), DARK.space);
  assert.equal(root.properties.get('color-scheme'), 'dark');
  assert.equal(root.getAttribute(COLORED_ATTRIBUTE), 'dark');
});

test('uses the neutral colors at once without a bridge or with a color it cannot read', async () => {
  const alone = setUp();
  alone.look.start(null);
  assert.equal(ground(alone.root), NEUTRAL_COLORS.light.space);

  const odd = setUp();
  odd.look.start(odd.window);
  odd.window.answer({ ...PINK, space: 'color(display-p3 1 0 0)' });
  await settle();
  assert.equal(ground(odd.root), NEUTRAL_COLORS.light.space);
  assert.deepEqual(odd.sink.lines.map(([level]) => level), ['warn']);
});
