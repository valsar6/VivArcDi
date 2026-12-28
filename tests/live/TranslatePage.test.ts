import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTranslatePage } from './scenarios/translatePage.js';

test('serves a German article and closes the server', async () => {
  const page = await startTranslatePage();
  try {
    const response = await fetch(page.url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    const html = await response.text();
    assert.ok(html.includes('<html lang="de">'));
    assert.ok(html.includes('<article>'));
  } finally {
    await page.close();
  }
  await assert.rejects(fetch(page.url));
});

test('answers 404 for an address it does not serve', async () => {
  const page = await startTranslatePage();
  try {
    const origin = new URL(page.url).origin;
    const missing = await fetch(`${origin}/nothing`);
    assert.equal(missing.status, 404);
    await missing.text();
  } finally {
    await page.close();
  }
});
