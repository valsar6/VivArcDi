import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IconSymbols } from '../../../src/shared/icons/IconSymbols.js';

const IDS = [
  'star', 'bookmark', 'heart', 'bolt', 'triangle', 'gear', 'bell', 'pin', 'chat', 'people', 'plane', 'ball',
  'moon', 'globe', 'music', 'camera', 'code', 'smile', 'home', 'book', 'mail', 'cloud', 'flag', 'key',
  'asterisk', 'bulb', 'tools', 'drop', 'circle', 'planet', 'leaf', 'paw', 'cutlery', 'video', 'skull',
];
const NEW_IDS = IDS.slice(-11);
const SEA_IDS = [
  'fish', 'jellyfish', 'starfish', 'whale', 'dolphin', 'octopus', 'crab', 'seahorse', 'swordfish', 'shark', 'turtle', 'seagull',
  'anchor', 'wave', 'shell', 'sailboat', 'lighthouse', 'helm', 'trident', 'coral', 'pearl', 'lifebuoy', 'compass', 'submarine',
  'treasure-map', 'pirate',
];
const KEBAB = /^[a-z]+(-[a-z]+)*$/;
const base = (): ReturnType<typeof IconSymbols.all> => IconSymbols.all().filter((symbol) => symbol.group === undefined);

test('has the symbols of the design with unique ids and a path each', () => {
  const symbols = base();
  assert.deepEqual(symbols.map((symbol) => symbol.id), IDS);
  assert.equal(new Set(symbols.map((symbol) => symbol.path)).size, IDS.length);
  symbols.forEach((symbol) => {
    assert.notEqual(symbol.path, '');
    assert.notEqual(symbol.label, '');
  });
});

test('registers the new symbols with unique ids and one path each', () => {
  const symbols = IconSymbols.all();
  assert.equal(new Set(symbols.map((symbol) => symbol.id)).size, symbols.length);
  NEW_IDS.forEach((id) => {
    const symbol = IconSymbols.byId(id);
    assert.ok(symbol, id);
    assert.notEqual(symbol.label, '');
    assert.notEqual(symbol.path, '', id);
  });
});

test('finds a symbol by id and gives undefined for an unknown id', () => {
  assert.equal(IconSymbols.byId('heart')?.id, 'heart');
  assert.equal(IconSymbols.byId('nothing'), undefined);
});

test('registers the sea symbols with an id, a label and one path each', () => {
  const sea = IconSymbols.all().filter((symbol) => symbol.group === 'Sea');
  assert.deepEqual(sea.map((symbol) => symbol.id).sort(), [...SEA_IDS].sort());
  sea.forEach((symbol) => {
    assert.match(symbol.id, KEBAB);
    assert.notEqual(symbol.label, '');
    assert.match(symbol.path, /^M[-\d.,\sA-Za-z]+$/, symbol.id);
    assert.equal(IconSymbols.byId(symbol.id), symbol);
  });
});

test('keeps every symbol id unique across the sets', () => {
  const symbols = IconSymbols.all();
  assert.ok(symbols.length >= 61);
  assert.equal(new Set(symbols.map((symbol) => symbol.id)).size, symbols.length);
  assert.equal(new Set(symbols.map((symbol) => symbol.path)).size, symbols.length);
});

test('lists the sea symbols after the base symbols', () => {
  const symbols = IconSymbols.all();
  assert.deepEqual(symbols.slice(0, IDS.length).map((symbol) => symbol.id), IDS);
  assert.deepEqual(symbols.slice(IDS.length).map((symbol) => symbol.id), SEA_IDS);
  assert.equal(symbols.length, 61);
});
