import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { keepingToolbars, waitForGroup } from './scenarios/keepToolbars.js';
import type { ToolbarKeeper } from './scenarios/keepToolbars.js';
import type { ToolbarLists } from './scenarios/toolbar.js';

const LISTS: ToolbarLists = { before: ['WorkspaceButton'], after: ['NewTab'] };
const GROUP = '.address-actions';
const COPY = '.copy';
const SITE = '.site';

function fakeKeeper(marker: string | null, calls: string[]): ToolbarKeeper {
  return {
    read: async (): Promise<ToolbarLists> => LISTS,
    marker: async (): Promise<string | null> => marker,
    choose: async (wave: string): Promise<void> => void calls.push(`choose ${wave}`),
    write: async (lists: ToolbarLists): Promise<void> => void calls.push(`write ${JSON.stringify(lists)}`),
    restore: async (lists: ToolbarLists): Promise<void> => void calls.push(`restore ${JSON.stringify(lists)}`),
  };
}

test('inCompact restores the wave and the toolbar lists', async () => {
  const still: string[] = [];
  const result = await keepingToolbars(fakeKeeper('still-water', still), async () => 'done');

  assert.equal(result, 'done');
  assert.deepEqual(still, [`restore ${JSON.stringify(LISTS)}`]);

  const none: string[] = [];
  await keepingToolbars(fakeKeeper(null, none), async () => undefined);
  assert.deepEqual(none, [`restore ${JSON.stringify(LISTS)}`]);

  const other: string[] = [];
  await keepingToolbars(fakeKeeper('ripple', other), async () => undefined);
  assert.deepEqual(other, ['choose ripple', `write ${JSON.stringify(LISTS)}`]);

  const failed: string[] = [];
  const failure = new Error('the check failed');
  await assert.rejects(
    keepingToolbars(fakeKeeper('ripple', failed), async () => Promise.reject(failure)),
    (error: Error) => error === failure,
  );
  assert.deepEqual(failed, ['choose ripple', `write ${JSON.stringify(LISTS)}`]);

  const broken = { ...fakeKeeper('still-water', []), restore: async (): Promise<void> => Promise.reject(new Error('restore failed')) };
  await assert.rejects(
    keepingToolbars(broken, async () => Promise.reject(failure)),
    (error: Error) => error === failure,
  );
});

test('inCompact names a missing address action group', async () => {
  const waits: string[] = [];
  const driver = {
    waitForElement: async (css: string): Promise<void> => {
      waits.push(css);
      throw new Error('timeout');
    },
  } as unknown as Pick<Driver, 'waitForElement'>;

  await assert.rejects(waitForGroup(driver, fakeKeeper('breaking-wave', []), GROUP), (error: Error) => {
    assert.ok(error.message.includes('the address action group is missing after the lists were written'));
    assert.ok(error.message.includes(JSON.stringify(LISTS)));
    assert.ok(error.message.includes('breaking-wave'));
    return true;
  });
  assert.deepEqual(waits, [GROUP]);

  await assert.rejects(waitForGroup(driver, fakeKeeper(null, []), GROUP), /wave none/);

  const present = { waitForElement: async (): Promise<void> => undefined } as unknown as Pick<Driver, 'waitForElement'>;
  await waitForGroup(present, fakeKeeper(null, []), GROUP);

  const missing: string[] = [];
  const withoutSite = {
    waitForElement: async (css: string): Promise<void> => {
      missing.push(css);
      if (css.endsWith(SITE)) {
        throw new Error('timeout');
      }
    },
  } as unknown as Pick<Driver, 'waitForElement'>;
  await assert.rejects(waitForGroup(withoutSite, fakeKeeper('breaking-wave', []), GROUP, [COPY, SITE]), (error: Error) => {
    assert.ok(error.message.includes(`the address action button ${SITE} is missing`));
    assert.ok(error.message.includes('breaking-wave'));
    assert.ok(error.message.includes(JSON.stringify(LISTS)));
    return true;
  });
  assert.deepEqual(missing, [GROUP, `${GROUP} ${COPY}`, `${GROUP} ${SITE}`]);
});
