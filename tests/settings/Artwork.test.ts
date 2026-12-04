import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { IconSection } from '../../src/settings/sections/IconSection.js';
import { CARD_ATTRIBUTE } from '../../src/settings/widgets/CardGroup.js';
import { sectionSetUp } from './support.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string): string => readFileSync(`${ROOT}${path}`, 'utf8');
const ART = 'specs/089-website-appearance/art/';

test('declares the VivArcDi icon as favicon', () => {
  assert.match(read('src/settings/settings.html'), /<link rel="icon" type="image\/svg\+xml" href="icons\/vivarcdi\.svg">/);
  assert.equal(read('src/settings/icons/vivarcdi.svg'), read(`${ART}vivarcdi.svg`));
});

test('shows the light and night wave images on the icon cards', () => {
  const setup = sectionSetUp();
  new IconSection({ write: (): Promise<void> => Promise.resolve() }).render(setup.element, setup.services);
  const images = setup.host.descendants()
    .filter((node) => node.hasAttribute(CARD_ATTRIBUTE))
    .map((card) => [card.getAttribute(CARD_ATTRIBUTE), card.descendants().find((part) => part.tagName === 'IMG')?.getAttribute('src')]);

  assert.deepEqual(images, [['vivarcdi', 'icons/vivarcdi.svg'], ['vivarcdi-dark', 'icons/vivarcdi-dark.svg']]);
  assert.equal(read('src/settings/icons/vivarcdi.svg'), read(`${ART}vivarcdi.svg`));
  assert.equal(read('src/settings/icons/vivarcdi-dark.svg'), read(`${ART}vivarcdi-dark.svg`));
});
