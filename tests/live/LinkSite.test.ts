import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startLinkSite } from './scenarios/linkSite.js';

test('serves a page that redirects to another host and a page that links to a third address', async () => {
  const site = await startLinkSite();
  try {
    const redirect = await fetch(`${site.origin}/redirect`, { redirect: 'manual' });
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), `${site.elsewhere}/login`);
    assert.notEqual(new URL(site.origin).hostname, new URL(site.elsewhere).hostname);
    const links = await (await fetch(`${site.origin}/links`)).text();
    assert.ok(links.includes(`href="${site.elsewhere}/elsewhere"`));
    assert.ok(links.includes('id="elsewhere"'));
    assert.equal((await fetch(`${site.origin}/login`)).status, 200);
  } finally {
    await site.close();
  }
});

test('answers 404 for an address it does not serve and refuses connections once closed', async () => {
  const site = await startLinkSite();
  assert.equal((await fetch(`${site.origin}/nothing`)).status, 404);
  await site.close();
  await assert.rejects(fetch(`${site.origin}/links`));
});
