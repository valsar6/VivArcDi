import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import type { Driver } from '../../scripts/live/Driver.js';
import { LAB_WINDOW_SIZE } from '../../scripts/live/LabWindow.js';
import { NO_LAB } from './fakes.js';
import { OUTSIDE_WORKSPACES } from './scenarios/seededWorkspace.js';
import scenario from './scenarios/the-lab-restarts-vivaldi-on-the-same-profile.live.js';

const MARK_TAB = { id: 7, url: 'about:blank#112-restart' };
const OTHER_TAB = { id: 8, url: 'https://example.com/' };
const LEAVE = ['click .workspaceMenuButton', `click .workspacePopup ${OUTSIDE_WORKSPACES}`];

interface Lab {
  steps: string[];
  notes: string[];
  size: { width: number; height: number };
  leaves: boolean;
}

function restartedLab(changes: Partial<Lab> = {}): Lab {
  return { steps: [], notes: [], size: LAB_WINDOW_SIZE, leaves: true, ...changes };
}

function closeTabs(lab: Lab, expression: string): Promise<unknown> {
  const remove = async (id: number): Promise<void> => {
    await new Promise((resolve) => setImmediate(resolve));
    lab.steps.push(`closed ${id}`);
  };
  const query = async (): Promise<unknown> => [MARK_TAB, OTHER_TAB];
  return runInNewContext(expression, { chrome: { tabs: { query, remove } } }) as Promise<unknown>;
}

function fakeDriver(lab: Lab): Driver {
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => {
      if (expression.includes('chrome.tabs.remove')) return closeTabs(lab, expression);
      if (expression.includes('innerWidth')) return JSON.stringify(lab.size);
      return null;
    },
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
    click: async (css: string): Promise<void> => {
      if (!lab.leaves) throw new Error(`${css} is missing`);
      lab.steps.push(`click ${css}`);
    },
    note: (text: string): void => void lab.notes.push(text),
  } as unknown as Driver;
}

function run(lab: Lab): Promise<void> {
  const driver = fakeDriver(lab);
  return scenario.run(driver, { ...NO_LAB, restart: async () => driver });
}

test('the restart scenario closes its tab and then leaves every workspace', async () => {
  const lab = restartedLab();

  await run(lab);

  assert.deepEqual(lab.steps, [`closed ${MARK_TAB.id}`, ...LEAVE]);
});

test('a failed restart check still closes its tab and leaves every workspace', async () => {
  const lab = restartedLab({ size: { width: 1, height: 1 } });

  await assert.rejects(run(lab), /the window size was not applied again/);

  assert.deepEqual(lab.steps, [`closed ${MARK_TAB.id}`, ...LEAVE]);
});

test('a restart scenario that cannot leave the workspace says so in a note', async () => {
  const lab = restartedLab({ leaves: false });

  await run(lab);

  assert.ok(lab.notes.includes('restart scenario: could not leave the workspace: Error: .workspaceMenuButton is missing'));
});
