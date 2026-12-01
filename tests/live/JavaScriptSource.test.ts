import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteForJavaScriptSource } from '../../scripts/live/JavaScriptSource.js';

test('quotes a selector with a double quote back to the same string', () => {
  const selector = '[data-name="Reload"]';

  assert.equal(JSON.parse(quoteForJavaScriptSource(selector)), selector);
});

test('keeps a backslash and a quote as JSON escapes them', () => {
  const value = `a${String.fromCharCode(92)}b"c`;

  assert.equal(JSON.parse(quoteForJavaScriptSource(value)), value);
});

test('quotes a line separator back to the same string', () => {
  const value = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c`;

  assert.equal(JSON.parse(quoteForJavaScriptSource(value)), value);
});

test('leaves no angle bracket or slash in the literal', () => {
  assert.equal(/[<>/]/.test(quoteForJavaScriptSource('</script>')), false);
});
