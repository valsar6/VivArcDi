import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { createSavedTab } from './scenarios/savedTab.js';

const URL = 'https://example.com/012/area-one';
const BOOKMARK_ID = '100';
const ROW = `[data-vivarcdi-link-id="${BOOKMARK_ID}"]`;
const NEVER_DRAWN = `Timed out waiting for document.querySelector(${JSON.stringify(ROW)})`;

interface Lab {
  bookmarks: string[];
  drawn: boolean;
  removable: boolean;
}

function fakeDriver(lab: Lab): Driver {
  return {
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('chrome.bookmarks.remove')) {
        if (!lab.removable) throw new Error('the window is gone');
        lab.bookmarks = lab.bookmarks.filter((id) => !expression.includes(id));
        return undefined;
      }
      lab.bookmarks.push(BOOKMARK_ID);
      return BOOKMARK_ID;
    },
    waitForElement: async (): Promise<void> => {
      if (!lab.drawn) throw new Error(NEVER_DRAWN);
    },
  } as unknown as Driver;
}

test('a saved tab with its row in the sidebar keeps its bookmark', async () => {
  const lab: Lab = { bookmarks: [], drawn: true, removable: true };

  const saved = await createSavedTab(fakeDriver(lab), URL);

  assert.deepEqual(saved, { bookmarkId: BOOKMARK_ID, row: ROW });
  assert.deepEqual(lab.bookmarks, [BOOKMARK_ID]);
});

test('a saved tab whose row never shows leaves no bookmark behind', async () => {
  const lab: Lab = { bookmarks: [], drawn: false, removable: true };

  await assert.rejects(createSavedTab(fakeDriver(lab), URL), { message: NEVER_DRAWN });

  assert.deepEqual(lab.bookmarks, []);
});

test('a bookmark that cannot be removed does not hide the missing row', async () => {
  const lab: Lab = { bookmarks: [], drawn: false, removable: false };

  await assert.rejects(createSavedTab(fakeDriver(lab), URL), { message: NEVER_DRAWN });
});
