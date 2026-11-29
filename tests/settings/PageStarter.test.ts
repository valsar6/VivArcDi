import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { SilentSink } from '../loader/fakes.js';
import { Logger } from '../../src/core/support/Logger.js';
import { MISSING_TEXT, PageStarter } from '../../src/settings/PageStarter.js';

test('draws one message when chrome.storage or vivaldi.prefs is missing', async () => {
  const document = new DomDocument();
  const nav = new DomNode('nav', document);
  const main = new DomNode('main', document);
  const sink = new SilentSink();
  await new PageStarter({ chrome: {}, vivaldi: undefined }, asElement(nav), asElement(main), new Logger('test', sink)).start();
  assert.deepEqual(main.children.map((child) => child.textContent), [MISSING_TEXT]);
  assert.deepEqual(nav.children, []);
  assert.deepEqual(sink.lines.map(([level]) => level), ['error']);
});
