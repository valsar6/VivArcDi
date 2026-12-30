import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { FakeAddress } from './support.js';
import { SilentSink } from '../loader/fakes.js';
import { Logger } from '../../src/core/support/Logger.js';
import { COLORED_ATTRIBUTE, PageLook } from '../../src/settings/look/PageLook.js';
import { MISSING_TEXT, PageStarter } from '../../src/settings/PageStarter.js';

test('draws one message when chrome.storage or vivaldi.prefs is missing', async () => {
  const document = new DomDocument();
  const nav = new DomNode('nav', document);
  const main = new DomNode('main', document);
  const sink = new SilentSink();
  const logger = new Logger('test', sink);
  const root = new DomNode('html', document);
  const look = new PageLook({ root: asElement(root), prefersDark: (): boolean => false, logger });
  await new PageStarter({ chrome: {}, vivaldi: undefined }, { nav: asElement(nav), main: asElement(main), search: asElement(new DomNode('div', document)), address: new FakeAddress() }, look, logger).start();
  assert.deepEqual(main.children.map((child) => child.textContent), [MISSING_TEXT]);
  assert.deepEqual(nav.children, []);
  assert.deepEqual(sink.lines.map(([level]) => level), ['error']);
  assert.equal(root.getAttribute(COLORED_ATTRIBUTE), 'light', 'the message is not left on a hidden page');
});
