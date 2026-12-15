import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOT_CHECK_NAME } from '../../scripts/live/checks/BootCheck.js';
import { ScenarioCatalog } from '../../scripts/live/scenarios/ScenarioCatalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LIVE_CHECK = /live: `([^`]+)`/g;
const DRAFT_STATUS = /^\| Status \| Draft \|/m;
const APPROVED_STATUS = /^\| Status \| Approved \|/m;
const PENDING_AMENDMENT = /^\| Amendment \|.*(Pending Tore's approval|not yet implemented)/m;
const SETTINGS_SPEC = '075';
const PINNED_SPEC = '058';
const PINNED_SCENARIO = 'the separator and the minus work on the pinned group';
const TEMPORARY_PROBES = ['the appear phase of the site info popup and a close press', 'the page focus during the appear phase of the site info popup'];
const SETTINGS_SCENARIOS = ['opens the VivArcDi Settings page', 'applies a wave layout from the settings page'];

interface LiveCheck {
  specs: string[];
  required: boolean;
}

function scenariosRequired(text: string): boolean {
  return !APPROVED_STATUS.test(text) && !PENDING_AMENDMENT.test(text);
}

function liveChecks(): Map<string, LiveCheck> {
  const specs = join(ROOT, 'specs');
  const checks = new Map<string, LiveCheck>();
  for (const folder of readdirSync(specs).filter((name) => /^\d{3}-/.test(name))) {
    const text = readFileSync(join(specs, folder, 'spec.md'), 'utf8');
    if (DRAFT_STATUS.test(text)) {
      continue;
    }
    for (const [, name] of text.matchAll(LIVE_CHECK)) {
      const known = checks.get(name ?? '') ?? { specs: [], required: false };
      checks.set(name ?? '', {
        specs: [...known.specs, folder.slice(0, 3)],
        required: known.required || scenariosRequired(text),
      });
    }
  }
  return checks;
}

test('every live check has a scenario', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));
  const checks = liveChecks();
  const provided = new Set([BOOT_CHECK_NAME, ...scenarios.map((scenario) => scenario.name)]);

  const missing = [...checks].filter(([name, check]) => check.required && !provided.has(name)).map(([name]) => name);
  assert.deepEqual(missing, []);
  for (const scenario of scenarios.filter((candidate) => !TEMPORARY_PROBES.includes(candidate.name))) {
    assert.ok(checks.get(scenario.name)?.specs.includes(scenario.spec), `${scenario.name} proves no criterion of spec ${scenario.spec}`);
  }
});

test('live checks of an approved spec or an unbuilt amendment wait for their scenarios', () => {
  assert.equal(scenariosRequired('| Status | Approved |'), false);
  assert.equal(scenariosRequired("| Status | Implemented |\n| Amendment | 2026-12-11: AC-27 added. Pending Tore's approval. |"), false);
  assert.equal(scenariosRequired('| Status | Implemented |\n| Amendment | AC-27 added. Approved by Tore; not yet implemented |'), false);
  assert.equal(scenariosRequired('| Status | Implemented |\n| Amendment | 2026-12-08: AC-25 added. Approved by Tore |'), true);
  assert.equal(scenariosRequired('| Status | Implemented |'), true);
});

test('scenarios are selected by name or spec number', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));

  assert.equal(ScenarioCatalog.select(scenarios, []).length, scenarios.length);
  assert.deepEqual(ScenarioCatalog.select(scenarios, ['011']).map((scenario) => scenario.spec), ['011']);
  assert.deepEqual(ScenarioCatalog.select(scenarios, ['nothing']), []);
});

test('the settings scenarios keep the name and spec of 075', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));
  for (const name of SETTINGS_SCENARIOS) {
    const scenario = scenarios.find((item) => item.name === name);
    assert.ok(scenario, `${name} has no scenario`);
    assert.equal(scenario.spec, SETTINGS_SPEC, `${name} proves spec ${scenario.spec}, not ${SETTINGS_SPEC}`);
  }
});

test('the pinned group scenario keeps the name and spec of 058', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));
  const scenario = scenarios.find((item) => item.name === PINNED_SCENARIO);
  assert.ok(scenario, `${PINNED_SCENARIO} has no scenario`);
  assert.equal(scenario.spec, PINNED_SPEC, `${PINNED_SCENARIO} proves spec ${scenario.spec}, not ${PINNED_SPEC}`);
});

test('unmatched lists the entries that select no scenario', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));

  assert.deepEqual(ScenarioCatalog.unmatched(scenarios, ['nothing', '011', PINNED_SCENARIO, '999']), ['nothing', '999']);
  assert.deepEqual(ScenarioCatalog.unmatched(scenarios, []), []);
});

test('loadFiles keeps the order of load', async () => {
  const folder = join(ROOT, 'tests', 'live', 'scenarios');
  const files = await ScenarioCatalog.loadFiles(folder);
  const scenarios = await ScenarioCatalog.load(folder);

  assert.deepEqual(files.map(({ scenario }) => scenario), scenarios);
  assert.deepEqual(files.map(({ file }) => file), [...files.map(({ file }) => file)].sort());
  assert.ok(files.every(({ file }) => file.endsWith('.live.ts') && !file.includes('/')));
});

const DYNAMIC_IMPORT = /\bimport\s*\(|\brequire\s*\(/;
const QUOTES = new Set(["'", '"', '`']);

function closingOf(text: string, start: number): number {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length && text[index] !== quote) {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

function withoutComments(text: string): string {
  let kept = '';
  let index = 0;
  while (index < text.length) {
    const char = text[index] ?? '';
    const pair = text.slice(index, index + 2);
    if (QUOTES.has(char)) {
      const end = closingOf(text, index);
      kept += text.slice(index, end);
      index = end;
    } else if (pair === '/*') {
      const end = text.indexOf('*/', index + 2);
      index = end === -1 ? text.length : end + 2;
    } else if (pair === '//') {
      const end = text.indexOf('\n', index);
      index = end === -1 ? text.length : end;
    } else {
      kept += char;
      index += 1;
    }
  }
  return kept;
}

const hasDynamicImport = (text: string): boolean => DYNAMIC_IMPORT.test(withoutComments(text));

test('live scenarios contain no dynamic imports', () => {
  assert.equal(hasDynamicImport("// import('./a.js')\nconst a = 1;"), false);
  assert.equal(hasDynamicImport("const url = 'https://x'; import('./a.js');"), true);
  assert.equal(hasDynamicImport("/**\n * {@link import('./a.js')}\n */\nconst a = 1;"), false);
  const folder = join(ROOT, 'tests', 'live', 'scenarios');
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts'))) {
    assert.equal(hasDynamicImport(readFileSync(join(folder, file), 'utf8')), false, `${file} holds a dynamic import or a require`);
  }
});
