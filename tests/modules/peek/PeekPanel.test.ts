import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { PageScripts } from '../../../src/modules/peek/PageScripts.js';
import type { PanelCommand } from '../../../src/modules/peek/PeekPanel.js';
import { PeekPanel } from '../../../src/modules/peek/PeekPanel.js';
import { PEEK_OPTIONS } from '../../../src/modules/peek/PeekOptions.js';
import { ScriptRunner } from '../../../src/core/browser/ScriptRunner.js';
import { FakeLoader, SilentSink } from '../../loader/fakes.js';
import { FakeDocument, FakeElement, answer } from './fakes.js';

const PEEK_STYLES = fileURLToPath(new URL('../../../src/styles/peek.scss', import.meta.url));

async function setUp(): Promise<{ panel: PeekPanel; container: FakeElement; webview: FakeElement; commands: PanelCommand[]; sink: SilentSink; host: { runtime: { lastError?: { message: string } } } }> {
  const container = new FakeElement('div');
  const document = new FakeDocument({});
  const host: { runtime: { lastError?: { message: string } } } = { runtime: {} };
  const sink = new SilentSink();
  const commands: PanelCommand[] = [];
  const runner = new ScriptRunner('Peek keys', new BrowserRuntime(host), new Logger('test', sink));
  const scripts = await PageScripts.load(new FakeLoader({ 'page/peek-links.js': 'LINKS', 'page/peek-keys.js': 'KEYS' }));
  const panel = new PeekPanel('https://a.example/', {
    document: document as unknown as Document,
    container: container as unknown as HTMLElement,
    size: PEEK_OPTIONS.defaults,
    partition: null,
    scripts,
    runner,
    token: 'token',
    onCommand: (command): number => commands.push(command),
    onConsoleMessage: (): void => undefined,
  });
  const webview = container.descendants().find((element) => element.tagName === 'webview') as FakeElement;
  return { panel, container, webview, commands, sink, host };
}

test('peek panel uninstalls its key script before closing', async () => {
  const { panel, container, webview } = await setUp();
  webview.dispatch('loadcommit', { isTopLevel: true, url: 'https://a.example/' });
  assert.equal(webview.executed.at(-1), 'KEYS\nVivArcDiPeekKeys.install("token");');
  panel.remove();
  assert.equal(webview.executed.at(-1), 'globalThis.VivArcDiPeekKeys?.uninstall();');
  assert.equal(webview.connectedAtRun.at(-1), true);
  assert.equal(container.children.length, 0);
});

test('peek panel warns once when its key script fails', async () => {
  const { panel, webview, sink, host } = await setUp();
  webview.dispatch('loadcommit', { isTopLevel: true, url: 'https://a.example/' });
  webview.dispatch('loadcommit', { isTopLevel: true, url: 'https://b.example/' });
  answer(webview, host, 'Cannot access contents of the page');
  answer(webview, host, 'Cannot access contents of the page');
  assert.equal(sink.lines.filter(([level]) => level === 'warn').length, 1);
  webview.throwOnExecute = true;
  panel.remove();
  assert.equal(sink.lines.filter(([level]) => level === 'warn').length, 1);
  assert.equal(panel.url, 'https://b.example/');
});

test('peek panel asks to close when the dimmed area is clicked', async () => {
  const { container, commands } = await setUp();
  const backdrop = container.children.find((child) => child.className === 'vivarcdi-peek-backdrop');
  backdrop?.dispatch('click');
  assert.deepEqual(commands, ['close']);
});

test('peek panel loads a link followed inside it in the same panel', async () => {
  const { panel, container, webview } = await setUp();
  let prevented = 0;
  webview.dispatch('newwindow', { targetUrl: 'https://a.example/next', preventDefault: (): number => (prevented += 1) });
  assert.equal(prevented, 1);
  assert.equal(webview.src, 'https://a.example/next');
  webview.dispatch('loadcommit', { isTopLevel: true, url: 'https://a.example/next' });
  assert.equal(panel.url, 'https://a.example/next');
  assert.equal(container.descendants().filter((element) => element.tagName === 'webview').length, 1);
});

test('peek panel puts the buttons in a column outside the panel in the order Close, Expand, Split', async () => {
  const { container } = await setUp();
  const [, panel, actions] = container.children;
  assert.equal(panel?.className, 'vivarcdi-peek-panel');
  assert.equal(actions?.className, 'vivarcdi-peek-actions');
  assert.equal(panel?.descendants().some((element) => element.tagName === 'button'), false);
  assert.deepEqual(actions?.children.map((button) => button.className), ['vivarcdi-peek-close', 'vivarcdi-peek-expand', 'vivarcdi-peek-split']);
  const css = sass.compile(PEEK_STYLES).css;
  const rule = /\.vivarcdi-peek-actions \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(rule, /flex-direction: column/);
  assert.match(rule, /position: absolute/);
});
