import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { START_PAGE, addressFieldShows, revertAddressFields } from './scenarios/addressActions.js';

const STALE = 'http://example.com/';

interface Field {
  url: string;
  values: string[];
  shown: string;
  escapes: number;
}

function fakeDriver(field: Field): Driver {
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> =>
      expression.includes('chrome.tabs.query') ? { url: field.url, values: [...field.values] } : true,
    press: async (key: string): Promise<void> => {
      if (key === 'Escape') {
        field.escapes += 1;
        field.values = field.values.map(() => field.shown);
      }
    },
  } as unknown as Driver;
}

test('the start page shows an empty address field', () => {
  assert.equal(addressFieldShows('', START_PAGE), true);
});

test('a file address shows as Vivaldi writes it', () => {
  assert.equal(addressFieldShows('file://', 'file:///'), true);
});

test('a submitted address left in the field does not show the address of the tab', () => {
  assert.equal(addressFieldShows(STALE, START_PAGE), false);
  assert.equal(addressFieldShows('', 'file:///'), false);
});

test('a stale address field is reverted with Escape', async () => {
  const field: Field = { url: START_PAGE, values: [STALE, STALE], shown: '', escapes: 0 };

  await revertAddressFields(fakeDriver(field));

  assert.deepEqual({ values: field.values, escapes: field.escapes }, { values: ['', ''], escapes: 1 });
});

test('an address field that matches its tab is left alone', async () => {
  const field: Field = { url: 'file:///', values: ['file://'], shown: 'file://', escapes: 0 };

  await revertAddressFields(fakeDriver(field));

  assert.equal(field.escapes, 0);
});

test('an address field that Escape does not revert fails the check', async () => {
  const field: Field = { url: START_PAGE, values: [STALE], shown: STALE, escapes: 0 };

  await assert.rejects(revertAddressFields(fakeDriver(field)), /the address field reads \["http:\/\/example.com\/"\] while the tab is at/);
});
