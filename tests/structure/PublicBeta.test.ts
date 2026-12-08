import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ReleaseNotes } from '../../scripts/release/ReleaseNotes.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';
import { Changelog } from './support/Changelog.js';
import { Compatibility } from './support/Compatibility.js';
import { MissingFeatures } from './support/MissingFeatures.js';
import { PublicBetaInputReader } from './support/PublicBetaInputReader.js';
import { Repository } from './support/Repository.js';
import type { PublicBetaInput } from './support/PublicBetaInput.js';
import type { SpecFolder } from './support/SpecFolder.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const REPO = 'valsar6/VivArcDi';
const README_LIMIT = 200;
const NO_CRITERIA = '–';

const input: PublicBetaInput = new PublicBetaInputReader(ROOT).read();

function indexRow(folder: string, phase: string, status: string): string {
  return `| [${folder}](${folder}/spec.md) | ${phase} | ${status} |`;
}

function featureRow(folder: string, title: string, status: string, criteria: string): string {
  return `| ${title} | How Arc does it. | [${title}](../specs/${folder}/spec.md) | ${status} | ${criteria} |`;
}

function notYetPage(rows: readonly string[], exceptions: readonly string[]): string {
  return [
    '# What is missing',
    '',
    '## Missing features',
    '',
    '| Feature | In Arc | Spec | Status | Criteria |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    '## Not an Arc feature',
    '',
    '| Spec | Why |',
    '|---|---|',
    ...exceptions,
    '',
  ].join('\n');
}

function specFolder(name: string, specText: string): SpecFolder {
  return { name, specText, hasDesign: true, hasTasks: true };
}

function changelogEntry(version: string, date: string, section: string, item: string): string {
  return `<a id="${version}"></a>\n## [${version}] - ${date}\n\n### ${section}\n- ${item}\n`;
}

const CHANGELOG_HEAD = [
  '# Changelog',
  '',
  'Versions before 0.87.0 are not listed here; their notes are in the',
  '[GitHub releases](https://github.com/valsar6/VivArcDi/releases).',
  '',
].join('\n');

const OUT_OF_ORDER = [
  CHANGELOG_HEAD,
  changelogEntry('0.87.0', '2026-12-08', 'Added', 'A page.'),
  changelogEntry('0.88.0', '2026-12-09', 'Added', 'A fix.'),
  changelogEntry('0.88.0', '2026-12-09', 'Fixed', 'The same fix.'),
].join('\n');

const BUG_REPORT_WITHOUT_FIELDS = 'body:\n  - type: input\n    attributes:\n      label: Steps to reproduce\n';

const VALID_SECURITY = 'Report it privately at https://github.com/valsar6/VivArcDi/security/advisories/new.';
const VALID_CONDUCT = 'This project follows the Contributor Covenant.';

test('the README stays under two hundred lines', () => {
  const lines = input.readme.split('\n').length - 1;
  assert.ok(lines < README_LIMIT, `README.md has ${lines} lines`);
});

test('every supported Vivaldi version has a selector file', () => {
  const page = Compatibility.parse(input.compatibility);
  assert.ok(page.rows().length > 0);
  assert.deepEqual(page.problems(input.selectorVersions), []);
});

test('a supported version without a selector file is reported', () => {
  const table = ['| Vivaldi | Channel | Selector file |', '|---|---|---|', '| 8.3.4191.52 | stable | 8.1 |'].join('\n');
  const page = Compatibility.parse(table);
  assert.deepEqual(page.problems(['8.4']), ['8.3.4191.52: no selector file in src/selectors/index.json covers it']);
});

test('the missing features agree with the spec index', () => {
  assert.deepEqual(MissingFeatures.parse(input.missingFeatures).problems(input.specIndex, input.specFolders), []);
});

test('a feature row with a stale status is reported', () => {
  const page = MissingFeatures.parse(
    notYetPage(
      [
        featureRow('019-space-theme-color', 'Theme color', 'Approved', NO_CRITERIA),
        featureRow('021-auto-hide-tab-bar', 'Auto-hide', 'Implemented', NO_CRITERIA),
      ],
      [],
    ),
  );
  const index = [
    indexRow('019-space-theme-color', '3', 'Draft'),
    indexRow('021-auto-hide-tab-bar', '3', 'Implemented'),
  ];
  const folders = [
    specFolder('019-space-theme-color', '| AC-1 | THE page SHALL exist |'),
    specFolder('021-auto-hide-tab-bar', '| AC-1 | THE page SHALL exist |'),
  ];
  assert.deepEqual(page.problems(index.join('\n'), folders), [
    '019-space-theme-color: the page says Approved, the index says Draft',
    '021-auto-hide-tab-bar: a status that is not missing',
  ]);
});

test('a feature in progress needs an approved spec', () => {
  const folder = '019-space-theme-color';
  const page = MissingFeatures.parse(
    notYetPage([featureRow(folder, 'Theme color', 'In progress', NO_CRITERIA)], []),
  );
  const folders = [specFolder(folder, '| AC-1 | THE page SHALL exist |')];
  assert.deepEqual(page.problems(indexRow(folder, '3', 'Approved'), folders), []);
  assert.deepEqual(page.problems(indexRow(folder, '3', 'Draft'), folders), [
    `${folder}: the page says In progress, the index says Draft`,
  ]);
});

test('every unbuilt feature spec is listed in the missing features page', () => {
  const page = MissingFeatures.parse(notYetPage([], []));
  const problems = page.problems(indexRow('099-some-feature', '3', 'Approved'), [
    specFolder('099-some-feature', '| AC-1 | THE page SHALL exist |'),
  ]);
  assert.deepEqual(problems, ['099-some-feature: Approved and not in the missing features page']);
  assert.deepEqual(MissingFeatures.parse(input.missingFeatures).problems(input.specIndex, input.specFolders), []);
});

test('the missing features cite criteria that exist', () => {
  const page = MissingFeatures.parse(
    notYetPage([featureRow('019-space-theme-color', 'Theme color', 'Draft', '019/AC-99')], []),
  );
  const problems = page.problems(indexRow('019-space-theme-color', '3', 'Draft'), [
    specFolder('019-space-theme-color', '| AC-1 | THE page SHALL exist |'),
  ]);
  assert.deepEqual(problems, ['019-space-theme-color: 019/AC-99 does not exist']);
  assert.deepEqual(MissingFeatures.parse(input.missingFeatures).problems(input.specIndex, input.specFolders), []);
});

test('the changelog has one entry per released version', () => {
  const changelog = Changelog.parse(input.changelog);
  assert.deepEqual(changelog.problems(input.packageVersion), []);
  assert.equal(changelog.versions()[0], input.packageVersion);
});

test('a changelog entry out of order is reported', () => {
  const changelog = Changelog.parse(OUT_OF_ORDER);
  assert.deepEqual(changelog.problems('0.87.0'), ['0.88.0 is listed twice', '0.87.0 comes after 0.88.0']);
});

test('a release below 1.0.0 says Beta in its notes', () => {
  const version = SemanticVersion.parse(input.packageVersion);
  assert.equal(version.major, 0);
  assert.match(new ReleaseNotes().compose(version, REPO), /^## Beta\n/);
});

test('the release notes link the changelog entry', () => {
  const version = SemanticVersion.parse(input.packageVersion);
  const notes = new ReleaseNotes().compose(version, REPO);
  const url = `https://github.com/${REPO}/blob/main/CHANGELOG.md#${input.packageVersion}`;
  assert.ok(notes.includes(url), notes);
  assert.ok(input.changelog.includes(`<a id="${input.packageVersion}"></a>`), input.packageVersion);
});

test('the bug report asks for the Vivaldi version and the diagnosis', () => {
  const repository = new Repository();
  assert.deepEqual(repository.problems(BUG_REPORT_WITHOUT_FIELDS, VALID_SECURITY, VALID_CONDUCT), [
    'the bug report has no Vivaldi version field',
    'the bug report has no diagnosis field that names VivArcDi Settings and installer status',
  ]);
  assert.deepEqual(repository.problems(input.bugReport, input.security, input.conduct), []);
});

test('the repository ships a security policy and a code of conduct', () => {
  const repository = new Repository();
  assert.deepEqual(repository.problems(input.bugReport, undefined, undefined), [
    'SECURITY.md is missing',
    'CODE_OF_CONDUCT.md is missing',
  ]);
  assert.deepEqual(repository.problems(input.bugReport, 'No channel here.', '# Code'), [
    'SECURITY.md names no private reporting channel',
    'CODE_OF_CONDUCT.md is not the Contributor Covenant',
  ]);
  assert.deepEqual(repository.problems(input.bugReport, input.security, input.conduct), []);
});
