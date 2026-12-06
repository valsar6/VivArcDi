import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IconSymbols } from '../../../src/shared/icons/IconSymbols.js';

const IDS = [
  'star', 'bookmark', 'heart', 'bolt', 'triangle', 'gear', 'bell', 'pin', 'chat', 'people', 'plane', 'ball',
  'moon', 'globe', 'music', 'camera', 'code', 'smile', 'home', 'book', 'mail', 'cloud', 'flag', 'key',
  'asterisk', 'bulb', 'tools', 'drop', 'circle', 'planet', 'leaf', 'paw', 'cutlery', 'video', 'skull',
];
const NEW_IDS = IDS.slice(-11);

test('has the symbols of the design with unique ids and a path each', () => {
  const symbols = IconSymbols.all();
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
  assert.equal(new Set(symbols.map((symbol) => symbol.path)).size, symbols.length);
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
