import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ColorFade, FADE_ATTRIBUTE, FADE_MS } from '../../../src/modules/spacetheme/ColorFade.js';
import { SpacePalette } from '../../../src/modules/spacetheme/SpacePalette.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { LOOK, PINK, ThemeDocument, ThemeNode } from './fakes.js';

const setUp = (): { document: ThemeDocument; fade: ColorFade; layers: () => DomNode[] } => {
  const document = new ThemeDocument();
  const fade = new ColorFade(asDocument(document), asElement(document.browser));
  return { document, fade, layers: () => document.browser.children.filter((node) => node.hasAttribute(FADE_ATTRIBUTE)) };
};

test('changes color with no fade when motion is reduced', () => {
  const { document, fade, layers } = setUp();
  document.reducedMotion = true;
  fade.from(LOOK);
  assert.deepEqual(layers(), []);
});

test('the old colors go away over the new ones and leave nothing', () => {
  const { fade, layers } = setUp();
  const old = SpacePalette.from(PINK, false);
  fade.from(old);
  const [layer] = layers() as ThemeNode[];
  assert.ok(layer instanceof ThemeNode);
  assert.equal(layer.properties.get('--vivarcdi-space'), old.space);
  assert.match(layer.properties.get('--vivarcdi-gradient') ?? '', /^linear-gradient/);
  assert.equal(layer.properties.get('--vivarcdi-grain'), old.grain);
  assert.deepEqual(layer.animations, [{ frames: [{ opacity: 1 }, { opacity: 0 }], options: { duration: FADE_MS, fill: 'forwards' } }]);
  layer.finish.forEach((listener) => listener());
  assert.deepEqual(layers(), []);
});

test('a flat palette fades from its flat color', () => {
  const { fade, layers } = setUp();
  fade.from(LOOK);
  assert.deepEqual([...(layers()[0]?.properties ?? [])], [['--vivarcdi-space', LOOK.space], ['--vivarcdi-gradient', 'none'], ['--vivarcdi-grain', 'none']]);
});

test('a second change replaces the fade of the first, and stop removes it', () => {
  const { fade, layers } = setUp();
  fade.from(LOOK);
  const [first] = layers();
  fade.from(SpacePalette.from(PINK, false));
  assert.equal(layers().length, 1);
  assert.notEqual(layers()[0], first);
  fade.stop();
  assert.deepEqual(layers(), []);
});
