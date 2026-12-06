import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ExtensionPinner } from '../../scripts/live/ExtensionPinner.js';
import { Report } from '../../scripts/live/Report.js';
import type { RunFacts } from '../../scripts/live/Report.js';
import { fakePage, tempDir } from './fakes.js';

const NOTE = 'extensions are not pinned: popups open from the page';
const NAME = 'Fixture extension';
const FACTS: RunFacts = {
  vivaldiVersion: '8.3.4191.52',
  payloadVersion: '0.81.4',
  catalogVersion: '8.1',
  browserLog: 'vivaldi.log',
  crashReports: [],
};

function vivaldi(withSetOnToolbar: boolean): object {
  const utils = { getToolbarExtensions: (callback: (list: object[]) => void): void => callback([{ id: 'fixture', name: NAME }]) };
  return { extensionActionUtils: withSetOnToolbar ? { ...utils, setOnToolbar: (): void => undefined } : utils };
}

async function pinned(withSetOnToolbar: boolean): Promise<Report> {
  const report = new Report(tempDir());
  const pinner = new ExtensionPinner([NAME], undefined, () => undefined, (text) => report.addNote(text));
  await pinner.pin(fakePage(vivaldi(withSetOnToolbar)));
  return report;
}

test('a lab without setOnToolbar adds a note to the report', async () => {
  const report = await pinned(false);

  assert.deepEqual(report.notes, [NOTE]);
  report.addNote(NOTE);
  assert.deepEqual(report.notes, [NOTE]);
  assert.equal(report.failed, false);

  await report.write(FACTS);
  const markdown = await readFile(join(report.directory, 'report.md'), 'utf8');
  const table = markdown.indexOf('| Check | Result | Detail |');
  const note = markdown.indexOf(`Note: ${NOTE}`);
  assert.ok(table !== -1 && note > table);
  assert.ok(note < markdown.indexOf('## Console'));
  const json = JSON.parse(await readFile(join(report.directory, 'report.json'), 'utf8')) as { notes: string[] };
  assert.deepEqual(json.notes, [NOTE]);

  const supported = await pinned(true);
  assert.deepEqual(supported.notes, []);
});
