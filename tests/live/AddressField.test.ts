import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { START_PAGE, addressFieldShows, revertAddressFields, waitForButtons } from './scenarios/addressActions.js';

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

test('the button wait names the state of the DOM at the timeout', async () => {
  const dom = {
    groups: 0, copyLinks: 0, siteControls: 0, toolbarBefore: 1, addressField: 1, browser: 0,
    activeElement: 'body', inner: '1260x1004', outer: '1276x1012',
  };
  const driver = {
    selector: (name: string): string => (name === 'browser' ? '#browser' : `.${name}`),
    waitFor: async (): Promise<void> => {
      throw new Error('timeout');
    },
    evaluate: async (): Promise<unknown> => dom,
  } as unknown as Driver;

  await assert.rejects(waitForButtons(driver, 'the site controls panel cannot be opened'), (error: Error) =>
    error.message === 'the site controls panel cannot be opened: the address field of the tab bar has no copy-link and site-controls buttons; DOM at timeout: groups=0, copyLinks=0, siteControls=0, toolbarBefore=1, addressField=1, browser=0, activeElement=body, inner=1260x1004, outer=1276x1012');
});

test('the button wait says when the DOM state cannot be read', async () => {
  const driver = {
    selector: (name: string): string => `.${name}`,
    waitFor: async (): Promise<void> => {
      throw new Error('timeout');
    },
    evaluate: async (): Promise<unknown> => {
      throw new Error('gone');
    },
  } as unknown as Driver;

  await assert.rejects(waitForButtons(driver, 'the site info cannot be opened'), /DOM at timeout: unreadable$/);
});
