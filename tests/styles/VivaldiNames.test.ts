import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const SELECTORS = fileURLToPath(new URL('../../src/selectors/', import.meta.url));
const PARTIAL = '_vivaldi.scss';

type Rule = 'equals' | 'in' | 'extends';
type Mapping = { rule: Rule; name: string } | { rule: 'style only' };
type Catalogs = Record<string, Record<string, string>>;

const MAPPING: Record<string, Mapping> = {
  browser: { rule: 'equals', name: 'browser' },
  'theme-dark': { rule: 'equals', name: 'themeDark' },
  'tabs-container': { rule: 'equals', name: 'tabsContainer' },
  'tabs-tabbar-container': { rule: 'equals', name: 'tabBar' },
  'tab-bar': { rule: 'equals', name: 'verticalTabBar' },
  'narrow-tab-bar': { rule: 'extends', name: 'tabBar' },
  'narrow-vertical-tab-bar': { rule: 'extends', name: 'tabBar' },
  strip: { rule: 'equals', name: 'tabStrip' },
  panels: { rule: 'in', name: 'panelAddButton' },
  'tab-strip': { rule: 'in', name: 'tabStrip' },
  resize: { rule: 'in', name: 'tabStripFrame' },
  'tab-position': { rule: 'in', name: 'pinnedTab' },
  'is-pinned': { rule: 'in', name: 'pinnedTab' },
  left: { rule: 'style only' },
  'vertical-tabs': { rule: 'style only' },
  right: { rule: 'in', name: 'sidebarEnd' },
  'tab-wrapper': { rule: 'equals', name: 'tabWrapper' },
  'tab-header': { rule: 'in', name: 'tabClose' },
  close: { rule: 'in', name: 'tabClose' },
  favicon: { rule: 'in', name: 'tabFavicon' },
  'button-toolbar': { rule: 'in', name: 'newTabButton' },
  'new-tab-button': { rule: 'equals', name: 'newTabButton' },
  'auto-hide-wrapper': { rule: 'equals', name: 'autoHideWrapper' },
  tab: { rule: 'style only' },
  active: { rule: 'style only' },
  title: { rule: 'style only' },
  'tab-audio': { rule: 'style only' },
  'stack-counter': { rule: 'style only' },
  'svg-tab-selection': { rule: 'style only' },
  'page-progress-indicator': { rule: 'style only' },
  'button-badge': { rule: 'style only' },
  'panels-container': { rule: 'style only' },
  switch: { rule: 'style only' },
  'auto-hide': { rule: 'style only' },
  'toolbar-spacer': { rule: 'style only' },
  'toolbar-spacer-flexible': { rule: 'style only' },
  'tabbar-nested-buttons': { rule: 'style only' },
  icons: { rule: 'style only' },
  expanded: { rule: 'style only' },
  overlay: { rule: 'style only' },
  'ui-region-panel': { rule: 'style only' },
  'panel-group': { rule: 'style only' },
  'slide-bar': { rule: 'style only' },
  'unified-ui': { rule: 'style only' },
  'window-header': { rule: 'style only' },
  mainbar: { rule: 'style only' },
  'window-footer': { rule: 'style only' },
};

const read = (path: string): string => readFileSync(path, 'utf8');

const source = (name: string): string => read(`${STYLES}${name}`);

function variablesOf(text: string): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const match = /^\$([a-z-]+): '([^']*)';$/.exec(line);
    const name = match?.[1];
    const value = match?.[2];
    if (name !== undefined && value !== undefined) {
      variables[name] = value;
    }
  }
  return variables;
}

const stylesheets = (): string[] => readdirSync(STYLES).filter((name) => name.endsWith('.scss') && name !== PARTIAL);

function catalogs(): Catalogs {
  const index = JSON.parse(read(`${SELECTORS}index.json`)) as { versions: string[] };
  const result: Catalogs = {};
  for (const version of index.versions) {
    result[version] = JSON.parse(read(`${SELECTORS}${version}.json`)) as Record<string, string>;
  }
  return result;
}

function matches(rule: Rule, value: string, selector: string): boolean {
  if (rule === 'equals') {
    return value === selector;
  }
  if (rule === 'in') {
    return selector.includes(value);
  }
  return value.startsWith(selector);
}

function problemsOf(all: Catalogs, variables: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const [version, catalog] of Object.entries(all)) {
    for (const [variable, mapping] of Object.entries(MAPPING)) {
      if (mapping.rule === 'style only') {
        continue;
      }
      const value = variables[variable];
      if (value === undefined) {
        continue;
      }
      const selector = catalog[mapping.name];
      if (selector === undefined) {
        problems.push(`${version}: ${mapping.name} is missing (${variable})`);
        continue;
      }
      if (!matches(mapping.rule, value, selector)) {
        problems.push(`${version}: ${variable} does not ${mapping.rule} ${mapping.name} (${selector})`);
      }
    }
  }
  return problems;
}

function vivaldiNames(variables: Record<string, string>): string[] {
  const names = new Set<string>();
  for (const value of Object.values(variables)) {
    for (const match of value.matchAll(/[.#][A-Za-z][\w-]*/g)) {
      const token = match[0];
      if (token !== undefined) {
        names.add(token);
      }
    }
  }
  return [...names];
}

function literalsIn(text: string, names: string[]): string[] {
  const cleaned = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '');
  return names.filter((token) => {
    const name = token.slice(1);
    const pattern = token.startsWith('#') ? `(?<![\\w-])#${name}(?![\\w-])` : `(?<!\\d)\\.${name}(?![\\w-])`;
    return new RegExp(pattern).test(cleaned);
  });
}

test('_vivaldi.scss defines every Vivaldi name the styles use', () => {
  const variables = variablesOf(source(PARTIAL));
  assert.deepEqual(Object.keys(variables).sort(), Object.keys(MAPPING).sort());
  const others = stylesheets().map(source).join('\n');
  for (const name of Object.keys(variables)) {
    assert.ok(others.includes(`#{$${name}}`), `${name} is used`);
  }
});

test('every mirrored variable equals its catalog selector in every catalog', () => {
  const problems = problemsOf(catalogs(), variablesOf(source(PARTIAL)));
  assert.deepEqual(problems, []);
});

test('a mirrored name missing in a catalog fails', () => {
  const all = catalogs();
  const version = Object.keys(all)[0];
  assert.ok(version !== undefined);
  const original = all[version];
  assert.ok(original !== undefined);
  const catalog: Record<string, string> = { ...original };
  catalog.tabStrip = `${catalog.tabStrip ?? ''} .changed`;
  delete catalog.tabWrapper;
  const problems = problemsOf({ [version]: catalog }, variablesOf(source(PARTIAL)));
  assert.equal(problems.length, 2);
  assert.ok(problems.some((line) => line.includes(version) && line.includes('tabWrapper')), problems.join('\n'));
  assert.ok(problems.some((line) => line.includes(version) && line.includes('tabStrip')), problems.join('\n'));
});

test('no stylesheet writes a Vivaldi name as a literal', () => {
  const names = vivaldiNames(variablesOf(source(PARTIAL)));
  assert.ok(literalsIn('#browser .tab-strip', names).length > 0, 'the check finds literals');
  for (const file of stylesheets()) {
    assert.deepEqual(literalsIn(source(file), names), [], file);
  }
});
