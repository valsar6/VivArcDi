import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SelectorCatalog } from '../../src/core/dom/SelectorCatalog.js';
import { SelectorCheck } from '../../scripts/live/checks/SelectorCheck.js';
import type { SelectorState, StateMap } from '../../scripts/live/checks/SelectorStates.js';
import type { Driver } from '../../scripts/live/Driver.js';
import type { Session } from '../../scripts/live/Session.js';
import { quoteForJavaScriptSource } from '../../scripts/live/JavaScriptSource.js';
import { tempDir, writeJson } from './fakes.js';

function session(present: string[]): Session {
  const driver = {
    waitFor: async (expression: string) => {
      if (!present.some((css) => expression === `document.querySelector(${JSON.stringify(css)})`)) {
        throw new Error(`Timed out waiting for ${expression}`);
      }
    },
  } as unknown as Driver;
  return { driver, console: undefined as never };
}

function present(css: string): Session {
  const driver = { waitFor: async (expression: string) => assert.equal(expression, `document.querySelector(${quoteForJavaScriptSource(css)})`) } as unknown as Driver;
  return { driver, console: undefined as never };
}

function state(name: string, log: string[], fails = false): SelectorState {
  return {
    enter: async (): Promise<void> => {
      log.push(`enter ${name}`);
      if (fails) {
        throw new Error('no button');
      }
    },
    leave: async () => void log.push(`leave ${name}`),
  };
}

test('selector check reports every selector of the version', async () => {
  const log: string[] = [];
  const selectors = { browser: '#browser', tabStrip: '.tab-strip', workspacePopup: '.WorkspacePopup', splitView: '.split' };
  const states = { workspacePopup: 'workspace-popup', splitView: { notChecked: 'needs a split view' } };
  const known = { default: state('default', log), 'workspace-popup': state('workspace-popup', log) };

  const results = await new SelectorCheck(selectors, states, known).run(session(['#browser', '.WorkspacePopup']));

  assert.deepEqual(
    results.map(({ name, outcome }) => [name, outcome]),
    [
      ['selector browser', 'pass'],
      ['selector tabStrip', 'fail'],
      ['selector workspacePopup', 'pass'],
      ['selector splitView', 'not checked'],
    ],
  );
  assert.equal(results[3]?.detail, 'needs a split view');
  assert.deepEqual(log, ['enter default', 'leave default', 'enter workspace-popup', 'leave workspace-popup']);
});

test('does not check the selectors of a state the lab cannot offer', async () => {
  const log: string[] = [];
  const known = { default: state('default', log), popup: { ...state('popup', log), unavailable: async (): Promise<string> => 'needs an extension' } };

  const results = await new SelectorCheck({ popup: '.popup' }, { popup: 'popup' }, known).run(session([]));

  assert.deepEqual(results, [{ name: 'selector popup', outcome: 'not checked', detail: 'needs an extension' }]);
  assert.deepEqual(log, []);
});

test('fails the selectors of a state the harness cannot enter', async () => {
  const known = { default: state('default', []), 'pinned-tab': state('pinned-tab', [], true) };

  const results = await new SelectorCheck({ pinnedTab: '.is-pinned' }, { pinnedTab: 'pinned-tab' }, known).run(session([]));

  assert.equal(results[0]?.outcome, 'fail');
  assert.match(results[0]?.detail ?? '', /could not enter pinned-tab: Error: no button/);
});

test('selector check matches versions like the catalog', async () => {
  const folder = tempDir();
  writeJson(join(folder, 'index.json'), { versions: ['8.1', '8.4'] });
  writeJson(join(folder, '8.1.json'), { browser: '#browser-81' });
  writeJson(join(folder, '8.4.json'), { browser: '#browser-84' });

  for (const vivaldi of ['8.3.4191.44', '8.5.1.2', '8.0.1.1', 'unknown']) {
    const catalog = await SelectorCheck.catalogFor(folder, vivaldi);
    const expected = SelectorCatalog.bestMatch(['8.1', '8.4'], vivaldi);
    assert.equal(catalog.version, expected, vivaldi);
  }
  assert.deepEqual(await SelectorCheck.catalogFor(folder, '8.3.4191.44'), { version: '8.1', selectors: { browser: '#browser-81' } });
  assert.deepEqual(await SelectorCheck.catalogFor(folder, '8.0.1.1'), { version: null, selectors: {} });
});

test('selector check lists a state for every popup selector of 8.1', () => {
  const root = join(import.meta.dirname, '..', '..');
  const read = (path: string): Record<string, unknown> => JSON.parse(readFileSync(join(root, path), 'utf8')) as Record<string, unknown>;
  const selectors = read('src/selectors/8.1.json');
  const states = read('tests/live/selector-states.json');

  for (const key of ['siteInfoPopup', 'bookmarkPopup', 'extensionPopup', 'sidebarEnd']) {
    assert.equal(typeof selectors[key], 'string', key);
    assert.ok(key in states, key);
  }
  assert.equal(selectors.extensionPopup, '#browser > div.extension-popup');
  assert.equal(selectors.sidebarEnd, '#tabs-tabbar-container.right');
  assert.equal('extensionPopupArrow' in selectors, false);
});

test('selector check checks extensionPopup against every version catalog', async () => {
  const root = join(import.meta.dirname, '..', '..');
  const read = <T>(path: string): T => JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
  const states = read<StateMap>('tests/live/selector-states.json');
  const entry = states['extensionPopup'];
  const { versions } = read<{ versions: string[] }>('src/selectors/index.json');

  assert.ok(versions.includes('8.1') && versions.includes('8.3') && versions.includes('8.4'));
  assert.equal(typeof entry, 'string');
  const name = typeof entry === 'string' ? entry : '';
  for (const version of versions) {
    const catalog = read<Record<string, string>>(`src/selectors/${version}.json`);
    const css = catalog['extensionPopup'] ?? '';
    const log: string[] = [];
    const known = { default: state('default', log), [name]: state(name, log) };

    const results = await new SelectorCheck({ extensionPopup: css }, states, known).run(present(css));

    assert.deepEqual(results.map(({ name, outcome }) => [name, outcome]), [['selector extensionPopup', 'pass']], version);
    assert.deepEqual(log, [`enter ${name}`, `leave ${name}`], version);
  }
});

test('site info popup selector matches the address field and the browser root', () => {
  const path = join(import.meta.dirname, '..', '..', 'src', 'selectors', '8.1.json');
  const selectors = JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;

  assert.equal(
    selectors['siteInfoPopup'],
    ':is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .SiteInfoButton > .button-popup, #browser > .SiteInfo.button-popup',
  );
});
