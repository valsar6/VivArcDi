import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ColorFade, FADE_ATTRIBUTE, FADE_MS } from '../../../src/modules/spacetheme/ColorFade.js';
import { SpacePalette } from '../../../src/modules/spacetheme/SpacePalette.js';
import { asDocument, asElement } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { BLUE, LOOK, PINK, ThemeDocument, ThemeNode } from './fakes.js';

const OLD = SpacePalette.from(PINK, false);
const SHOWN = SpacePalette.from(BLUE, false);

const setUp = (): { document: ThemeDocument; fade: ColorFade; layers: () => DomNode[] } => {
  const document = new ThemeDocument();
  const fade = new ColorFade(asDocument(document), asElement(document.browser));
  return { document, fade, layers: () => document.browser.children.filter((node) => node.hasAttribute(FADE_ATTRIBUTE)) };
};

test('changes color with no fade when motion is reduced', () => {
  const { document, fade, layers } = setUp();
  document.reducedMotion = true;
  fade.from(OLD, SHOWN);
  assert.deepEqual(layers(), []);
});

test('the old colors go away over the new ones and leave nothing', () => {
  const { fade, layers } = setUp();
  fade.from(OLD, SHOWN);
  const [layer] = layers() as ThemeNode[];
  assert.ok(layer instanceof ThemeNode);
  assert.equal(layer.properties.get('--vivarcdi-space'), OLD.space);
  assert.match(layer.properties.get('--vivarcdi-gradient') ?? '', /^linear-gradient/);
  assert.equal(layer.properties.get('--vivarcdi-grain'), OLD.grain);
  assert.deepEqual(layer.animations, [{ frames: [{ opacity: 1 }, { opacity: 0 }], options: { duration: FADE_MS, fill: 'forwards' } }]);
  layer.finish.forEach((listener) => listener());
  assert.deepEqual(layers(), []);
});

test('a flat palette changes with no fade, before or after', () => {
  const { fade, layers } = setUp();
  fade.from(LOOK, SHOWN);
  fade.from(OLD, LOOK);
  assert.deepEqual(layers(), []);
});

test('the fixed ends of the tab bar fade with the window', () => {
  const { document, fade } = setUp();
  const ends = ['data-vivarcdi-fixed-top', 'data-vivarcdi-fixed-bottom', 'data-vivarcdi-library-footer'].map((name) => {
    const end = document.createElement('div');
    end.setAttribute(name, '');
    return end;
  });
  document.browser.append(...ends);
  fade.from(OLD, SHOWN);
  assert.deepEqual(ends.map((end) => end.children.map((layer) => layer.properties.get('--vivarcdi-space'))), ends.map(() => [OLD.space]));
  fade.stop();
  assert.deepEqual(ends.flatMap((end) => end.children), []);
});

test('a second change replaces the fade of the first, and stop removes it', () => {
  const { fade, layers } = setUp();
  fade.from(OLD, SHOWN);
  const [first] = layers();
  fade.from(SHOWN, OLD);
  assert.equal(layers().length, 1);
  assert.notEqual(layers()[0], first);
  fade.stop();
  assert.deepEqual(layers(), []);
});
