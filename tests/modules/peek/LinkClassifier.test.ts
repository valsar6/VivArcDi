import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LinkClassifier } from '../../../src/modules/peek/LinkClassifier.js';
import type { LinkClick, PeekTriggers } from '../../../src/modules/peek/LinkClassifier.js';

const allOn: PeekTriggers = { shiftClick: true, pinnedCrossSite: true, anyCrossSite: true, pinnedNewTab: true, anyNewTab: true };
const defaults: PeekTriggers = { shiftClick: true, pinnedCrossSite: true, anyCrossSite: false, pinnedNewTab: true, anyNewTab: false };

function click(change: Partial<LinkClick> = {}): LinkClick {
  return {
    button: 0,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    href: 'https://www.youtube.com/watch',
    target: '',
    pageUrl: 'https://mail.google.com/inbox',
    pinned: false,
    ...change,
  };
}

const peeks = (triggers: PeekTriggers, change: Partial<LinkClick>): boolean =>
  new LinkClassifier(triggers).classify(click(change)).peek;

test('link classifier ignores disabled triggers', () => {
  const none: PeekTriggers = { shiftClick: false, pinnedCrossSite: false, anyCrossSite: false, pinnedNewTab: false, anyNewTab: false };
  assert.equal(peeks(none, { shiftKey: true }), false);
  assert.equal(peeks(none, { pinned: true }), false);
  assert.equal(peeks(none, {}), false);
  assert.equal(peeks({ ...allOn, shiftClick: false }, { shiftKey: true, href: 'https://mail.google.com/x' }), false);
  assert.equal(peeks({ ...allOn, pinnedCrossSite: false }, { pinned: true }), false);
});

test('link classifier leaves plain clicks in ordinary tabs by default', () => {
  assert.equal(peeks(defaults, {}), false);
  assert.equal(peeks(allOn, {}), true);
});

test('link classifier opens shift clicks in Peek instead of a new window', () => {
  const decision = new LinkClassifier(defaults).classify(click({ shiftKey: true, href: 'https://mail.google.com/x' }));
  assert.deepEqual(decision, { peek: true, disposition: 'new-window' });
});

test('link classifier opens links to another site in pinned tabs', () => {
  assert.equal(peeks(defaults, { pinned: true }), true);
  assert.equal(peeks(defaults, { pinned: true, href: 'https://docs.google.com/d' }), false);
});

test('link classifier leaves other buttons, modifiers and non-web links to Vivaldi', () => {
  assert.equal(peeks(allOn, { button: 1, shiftKey: true }), false);
  assert.equal(peeks(allOn, { metaKey: true, pinned: true }), false);
  assert.equal(peeks(allOn, { ctrlKey: true, shiftKey: true }), false);
  assert.equal(peeks(allOn, { altKey: true, pinned: true }), false);
  assert.equal(peeks(allOn, { shiftKey: true, href: 'mailto:someone@example.com' }), false);
});

test('link classifier reports what Vivaldi would have done', () => {
  const classifier = new LinkClassifier(defaults);
  assert.equal(classifier.classify(click({ pinned: true, target: '_blank' })).disposition, 'new-tab');
  assert.equal(classifier.classify(click({ pinned: true })).disposition, 'same-tab');
});

test('link classifier peeks same-site blank links in pinned tabs', () => {
  const blank = { pinned: true, target: '_blank', href: 'https://mail.google.com/other' };
  assert.equal(peeks(defaults, blank), true);
  assert.equal(new LinkClassifier(defaults).classify(click(blank)).disposition, 'new-tab');
});

test('link classifier ignores disabled new-tab trigger', () => {
  const blank = { pinned: true, target: '_blank', href: 'https://mail.google.com/other' };
  assert.equal(peeks({ ...defaults, pinnedNewTab: false }, blank), false);
  assert.equal(peeks({ ...allOn, anyNewTab: false, pinnedNewTab: false }, { ...blank, pinned: false }), false);
});

test('link classifier leaves blank links in ordinary tabs by default', () => {
  const blank = { target: '_blank', href: 'https://mail.google.com/other' };
  assert.equal(peeks(defaults, blank), false);
  assert.equal(peeks({ ...defaults, anyNewTab: true }, blank), true);
});

test('link classifier leaves same-site plain links in pinned tabs', () => {
  assert.equal(peeks(defaults, { pinned: true, href: 'https://mail.google.com/other' }), false);
});

test('link classifier peeks a plain left click on a blank link of a pinned tab on any site', () => {
  const blank = { pinned: true, target: '_blank' };
  assert.equal(peeks(defaults, { ...blank, href: 'https://mail.google.com/other' }), true);
  assert.equal(peeks(defaults, { ...blank, href: 'https://docs.google.com/d' }), true);
  assert.equal(peeks(defaults, { ...blank, href: 'https://www.youtube.com/watch' }), true);
  assert.equal(peeks(defaults, { ...blank, metaKey: true }), false);
  assert.equal(peeks(defaults, { ...blank, ctrlKey: true }), false);
  assert.equal(peeks(defaults, { ...blank, altKey: true }), false);
  assert.equal(peeks(defaults, { ...blank, button: 1 }), false);
});

test('link classifier lets a same-site plain link of a pinned tab navigate the tab', () => {
  const decision = new LinkClassifier(defaults).classify(click({ pinned: true, href: 'https://mail.google.com/other' }));
  assert.deepEqual(decision, { peek: false, disposition: 'same-tab' });
});
