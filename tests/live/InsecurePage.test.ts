import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outsideAddress, startInsecurePage } from './scenarios/insecurePage.js';

const LOOPBACK = { address: '127.0.0.1', family: 'IPv4', internal: true };
const VERSION_6 = { address: 'fe80::1', family: 'IPv6', internal: false };
const OUTSIDE = { address: '10.1.0.136', family: 'IPv4', internal: false };

test('serves the insecure page on an address that is not the loopback one', () => {
  assert.equal(outsideAddress([LOOPBACK, VERSION_6, OUTSIDE]), OUTSIDE.address);
});

test('a machine with no address but the loopback one fails the check', () => {
  assert.throws(() => outsideAddress([LOOPBACK, VERSION_6]), /no address outside the loopback one/);
});

test('serves a page over http and closes the server', async () => {
  const page = await startInsecurePage(LOOPBACK.address);
  try {
    assert.equal(new URL(page.url).protocol, 'http:');
    const response = await fetch(page.url);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.match(await response.text(), /<title>/);
  } finally {
    await page.close();
  }
  await assert.rejects(fetch(page.url));
});
