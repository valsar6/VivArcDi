import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { OUTSIDE_WORKSPACES, withSeededWorkspace } from './scenarios/seededWorkspace.js';

const SEED = { name: 'Lab Three', url: 'https://vivarcdi.invalid/space/live-088' };
const BEFORE = ['Lab One', 'Lab Two'];

interface Lab {
  names: string[];
  windowWorkspace: string | null;
  bookmarks: number;
  leaves: boolean;
}

function seededLab(leaves = true): Lab {
  return { names: [...BEFORE], windowWorkspace: null, bookmarks: 0, leaves };
}

function seed(lab: Lab): void {
  lab.names.push(SEED.name);
  lab.windowWorkspace = 'seeded-id';
  lab.bookmarks = 1;
}

function fakeDriver(lab: Lab, notes: string[]): Driver {
  const answer = (expression: string): unknown => {
    if (expression.includes('vivaldi.prefs.set')) {
      lab.names = lab.names.filter((name) => name !== SEED.name);
      lab.bookmarks = 0;
      return 1;
    }
    if (expression.includes('entry.name)')) return [...lab.names];
    if (expression.includes('chrome.bookmarks.remove')) {
      lab.bookmarks = 0;
      return [];
    }
    if (expression.includes('found.length')) return lab.bookmarks;
    if (expression.includes('chrome.tabs.create')) return lab.windowWorkspace;
    return true;
  };
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
    press: async (): Promise<void> => undefined,
    click: async (css: string): Promise<void> => {
      if (css.includes(OUTSIDE_WORKSPACES) && lab.leaves) lab.windowWorkspace = null;
    },
    note: (text: string): void => void notes.push(text),
  } as unknown as Driver;
}

test('the window leaves the seeded workspace and the workspace and its bookmark are removed after the check', async () => {
  const lab = seededLab();

  await withSeededWorkspace(fakeDriver(lab, []), SEED, async () => seed(lab));

  assert.deepEqual(lab, { names: BEFORE, windowWorkspace: null, bookmarks: 0, leaves: true });
});

test('a window left in the seeded workspace fails the check', async () => {
  const lab = seededLab(false);

  await assert.rejects(
    withSeededWorkspace(fakeDriver(lab, []), SEED, async () => seed(lab)),
    /a new tab goes to workspace seeded-id/,
  );
});

test('a failed check keeps its error and only notes a failed removal', async () => {
  const lab = seededLab(false);
  const notes: string[] = [];

  await assert.rejects(
    withSeededWorkspace(fakeDriver(lab, notes), SEED, async () => {
      seed(lab);
      throw new Error('the workspace never appeared');
    }),
    /the workspace never appeared/,
  );

  assert.equal(notes.length, 1);
  assert.match(notes[0] ?? '', /could not remove the seeded workspace/);
});
