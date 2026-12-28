import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import {
  NATIVE_PAGE_BUTTON_ATTRIBUTE,
  NativePageButtons,
  PAGE_BUTTONS_ATTRIBUTE,
} from '../../../src/modules/addressactions/NativePageButtons.js';
import { immediateFrames } from '../folders/fakes.js';
import { FakeElement } from '../peek/fakes.js';
import { watched } from './fakes.js';

const ROOT = '#browser[data-vivarcdi-active]';
const FIELD = ':is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField';
const UUID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';

const catalog = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../src/selectors/8.1.json', import.meta.url)), 'utf8'),
) as Record<string, string>;

const stylesheet = (): string =>
  sass.compile(fileURLToPath(new URL('../../../src/styles/site-controls.scss', import.meta.url))).css;

const item = (classes: string): FakeElement => new FakeElement('div', { class: classes });

interface Setup {
  buttons: NativePageButtons;
  root: FakeElement;
  items: FakeElement[];
  change: () => void;
}

function setUp(items: FakeElement[], changed?: () => void): Setup {
  const root = new FakeElement('div');
  const document = {
    querySelectorAll: (selector: string): FakeElement[] => (selector === catalog['addressFieldItems'] ? [...items] : []),
  };
  const watcher = watched();
  const buttons = new NativePageButtons({
    document: document as unknown as Document,
    root: root as unknown as Element,
    items: catalog['addressFieldItems'] ?? '',
    watch: watcher.watch,
    timing: immediateFrames,
    ...(changed === undefined ? {} : { changed }),
  });
  return { buttons, root, items, change: watcher.change };
}

const marked = (items: FakeElement[]): boolean[] => items.map((element) => element.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE));

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function rulesWith(declaration: string): string[] {
  return [...stylesheet().matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)]
    .filter(([, , body]) => (body ?? '').includes(declaration))
    .flatMap(([, selector]) => (selector ?? '').split(/,\n/))
    .map((selector) => selector.trim())
    .filter((selector) => selector.includes(PAGE_BUTTONS_ATTRIBUTE));
}

test('native page buttons are hidden in the tab bar field only', () => {
  const { buttons, root, items } = setUp([item(`button-toolbar ${UUID.toUpperCase()}`), item(`${UUID} button-toolbar`)]);

  buttons.start();

  assert.equal(root.hasAttribute(PAGE_BUTTONS_ATTRIBUTE), true);
  assert.deepEqual(marked(items), [true, true]);
  const scope = `${ROOT}[${PAGE_BUTTONS_ATTRIBUTE}] ${FIELD}`;
  assert.deepEqual(rulesWith('display: none').sort(), [`${scope} :is(.create-qr-code, .PwaInstallButton)`]);
  assert.deepEqual(rulesWith('visibility: hidden'), [`${scope} [${NATIVE_PAGE_BUTTON_ATTRIBUTE}]`]);
  assert.deepEqual(rulesWith('visibility: visible'), [`${scope} [${NATIVE_PAGE_BUTTON_ATTRIBUTE}] .button-popup`]);
  assert.equal(catalog['nativePageButtons'], `${FIELD} :is(.create-qr-code, .PwaInstallButton)`);
  buttons.stop();
});

test('the marked translate item takes no room while its popup stays visible', () => {
  const scope = `${ROOT}[${PAGE_BUTTONS_ATTRIBUTE}] ${FIELD}`;
  const marked = rulesWith('visibility: hidden').find((selector) => selector === `${scope} [${NATIVE_PAGE_BUTTON_ATTRIBUTE}]`);
  assert.ok(marked, 'the marked item has a hidden rule');
  const body = /^[^{]*\[data-vivarcdi-native-page-button\]\s*\{([^}]*)\}/m.exec(stylesheet())?.[1] ?? '';
  assert.match(body, /width: 0/);
  assert.match(body, /min-width: 0/);
  assert.match(body, /max-width: 0/);
  assert.match(body, /margin: 0/);
  assert.match(body, /padding: 0/);
  assert.match(body, /overflow: visible/);
  assert.match(body, /visibility: hidden/);
  assert.match(body, /display: flex !important/);
  assert.equal(/display: none/.test(body), false);
  const popup = rulesWith('visibility: visible').find((selector) => selector.endsWith('.button-popup'));
  assert.ok(popup, 'the marked popup has a visible rule');
  const popupBody = /^[^{]*\[data-vivarcdi-native-page-button\]\s+\.button-popup\s*\{([^}]*)\}/m.exec(stylesheet())?.[1] ?? '';
  assert.match(popupBody, /width: max-content/);
  assert.match(popupBody, /max-width: none/);
  assert.match(popupBody, /height: auto/);
  const floating = rulesWith('width: var(--vivarcdi-popup-width)').find(
    (selector) => selector.includes(NATIVE_PAGE_BUTTON_ATTRIBUTE) && selector.endsWith('[data-vivarcdi-floating]'),
  );
  assert.ok(floating, 'the marked popup keeps the floating width');
});

test('find returns the button inside the marked translate item', () => {
  const inner = { tagName: 'BUTTON' } as unknown as HTMLElement;
  const marked = { querySelector: (selector: string): HTMLElement | null => (selector === 'button' ? inner : null) };
  const document = { querySelector: (): unknown => marked };
  assert.equal(NativePageButtons.find(document as unknown as Document), inner);
  const empty = { querySelector: (): null => null };
  assert.equal(NativePageButtons.find(empty as unknown as Document), null);
});

test('native page buttons leave the other items of the field unmarked', () => {
  const { buttons, items } = setUp([
    item('button-toolbar'),
    item(`SiteInfoButton ${UUID}`),
    item(`create-qr-code ${UUID}`),
    item(`button-toolbar named ${UUID}`),
    item('button-toolbar 1b4e28ba'),
    new FakeElement('div'),
  ]);

  buttons.start();

  assert.deepEqual(marked(items), [false, false, false, false, false, false]);
  buttons.stop();
});

test('native page buttons follow the items that Vivaldi adds and changes', async () => {
  const { buttons, items, change } = setUp([item(`button-toolbar ${UUID}`)]);
  buttons.start();
  items[0]?.setAttribute('class', 'button-toolbar');
  items.push(item(`button-toolbar ${UUID}`));

  change();
  await settle();

  assert.deepEqual(marked(items), [false, true]);
  buttons.stop();
});

test('native page buttons report once when the marked set changes', async () => {
  let changes = 0;
  const { buttons, items, change } = setUp([], () => {
    changes += 1;
  });
  buttons.start();
  assert.equal(changes, 0);
  const added = item(`button-toolbar ${UUID}`);
  items.push(added);
  change();
  await settle();
  assert.equal(changes, 1);
  added.setAttribute('class', 'button-toolbar');
  change();
  await settle();
  assert.equal(changes, 2);
  added.setAttribute('class', `button-toolbar ${UUID}`);
  change();
  await settle();
  assert.equal(changes, 3);
  change();
  await settle();
  assert.equal(changes, 3);
  items.splice(0, 1);
  change();
  await settle();
  assert.equal(changes, 4);
  buttons.stop();
  assert.equal(changes, 4);
});

test('native page buttons are restored on stop', async () => {
  const { buttons, root, items, change } = setUp([item(`button-toolbar ${UUID}`)]);
  buttons.start();

  buttons.stop();
  change();
  await settle();

  assert.equal(root.hasAttribute(PAGE_BUTTONS_ATTRIBUTE), false);
  assert.deepEqual(marked(items), [false]);
});
