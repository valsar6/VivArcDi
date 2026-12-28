import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArcFilePlace } from '../../src/settings/arcimport/ArcFilePlace.js';
import { ArcImportSection, DROP_AREA_ATTRIBUTE, MISSING_TEXT, PRIVATE_TEXT, WRONG_FILE_TEXT } from '../../src/settings/sections/ArcImportSection.js';
import type { DomNode } from '../core/dom.js';
import { EXAMPLE, outline, world } from './arcimport/fakes.js';
import type { World } from './arcimport/fakes.js';
import { sectionSetUp } from './support.js';

const tick = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const settled = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) {
    await tick();
  }
};
const texts = (host: DomNode): string[] => host.descendants().map((node) => node.textContent).filter((text) => text !== '');
const button = (host: DomNode, text: string): DomNode | undefined => host.descendants().find((node) => node.tagName === 'BUTTON' && node.textContent === text);
const rows = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.hasAttribute('data-vivarcdi-row'));
const writes = (made: World): string[] => made.chrome.calls.filter((call) => !call.startsWith('get'));

function draw(): { host: DomNode; made: World } {
  const { host, element, services } = sectionSetUp();
  const made = world();
  new ArcImportSection(made.importing, 'MacIntel').render(element, services);
  return { host, made };
}

async function drop(host: DomNode, text: string): Promise<void> {
  const area = host.descendants().find((node) => node.hasAttribute(DROP_AREA_ATTRIBUTE));
  let prevented = false;
  area?.bubble({ type: 'drop', preventDefault: (): boolean => (prevented = true), dataTransfer: { files: [{ text: (): Promise<string> => Promise.resolve(text) }] } } as unknown as Event);
  assert.equal(prevented, true);
  await settled();
}

test('lists the spaces of an Arc sidebar with their counts', async () => {
  const { host } = draw();
  await drop(host, EXAMPLE);
  assert.deepEqual(rows(host).map((row) => texts(row).slice(0, 2)), [
    ['Favorites', '3 links'],
    ['Home', '2 folders, 3 links, 2 open tabs'],
    ['Work', '1 folder, 2 links, 0 open tabs'],
    ['Also import open tabs', 'The tabs below the line in Arc, in a folder of their own in each space.'],
  ]);
});

test('writes nothing before the import is confirmed', async () => {
  const { host, made } = draw();
  await drop(host, EXAMPLE);
  rows(host)[2]?.click();
  assert.deepEqual(writes(made), []);
  button(host, 'Import')?.click();
  await settled();
  assert.deepEqual(outline(made.chrome, 'Home').length > 1, true);
  assert.deepEqual(outline(made.chrome, 'Work'), []);
  assert.deepEqual(made.asked.map(({ names }) => names), [['Home']]);
  assert.ok(texts(host).some((text) => text.startsWith('Added ')));
});

test('takes the import back from the result and forgets a cancelled file', async () => {
  const { host, made } = draw();
  await drop(host, EXAMPLE);
  button(host, 'Cancel')?.click();
  assert.equal(button(host, 'Import'), undefined);
  await drop(host, EXAMPLE);
  button(host, 'Import')?.click();
  await settled();
  button(host, 'Undo')?.click();
  await settled();
  assert.ok(texts(host).some((text) => text.startsWith('Removed 10 imported items.')));
  assert.equal(button(host, 'Undo'), undefined);
  assert.deepEqual(outline(made.chrome, 'Favorites'), ['My mail https://mail.example/']);
});

test('refuses a file that is not an Arc sidebar', async () => {
  const { host, made } = draw();
  await drop(host, '{"roots":{}}');
  assert.equal(texts(host)[0], WRONG_FILE_TEXT);
  assert.match(WRONG_FILE_TEXT, /StorableSidebar\.json/);
  assert.notEqual(button(host, 'Choose file…'), undefined);
  assert.deepEqual(made.chrome.calls, []);
});

test('offers no import in a private window or without bookmarks', () => {
  const priv = sectionSetUp({ priv: true });
  new ArcImportSection(world().importing, '').render(priv.element, priv.services);
  assert.deepEqual(texts(priv.host), [PRIVATE_TEXT]);
  const missing = sectionSetUp();
  new ArcImportSection(null, '').render(missing.element, missing.services);
  assert.deepEqual(texts(missing.host), [MISSING_TEXT]);
});

test('says where the file is on each system', () => {
  assert.match(ArcFilePlace.text('MacIntel'), /~\/Library\/Application Support\/Arc\/.*Cmd\+Shift\+G/);
  assert.match(ArcFilePlace.text('Win32'), /%LOCALAPPDATA%/);
  assert.match(ArcFilePlace.text('Linux x86_64'), /never ran on Linux/);
});
