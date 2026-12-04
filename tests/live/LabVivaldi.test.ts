import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LabVivaldi } from '../../scripts/live/LabVivaldi.js';
import type { LabBuild } from '../../scripts/live/LabVivaldi.js';

const SCRIPT = '/lab/scripts/live/lab.py';
const BUILD: LabBuild = {
  executable: '/lab/Vivaldi',
  vivaldiVersion: '8.3.4191.52',
  resourcesDir: '/lab/Resources/vivaldi',
  labDir: '/cache/vivarcdi/lab/stable-8.3.4191.52',
};
const DEPLOY = { dist: '/worktree/dist', payloadVersion: '0.59.0' };

interface Recorded {
  command: string;
  args: string[];
}

test('deploy asks lab.py for the prepared copy with dist and the payload version', async () => {
  const calls: Recorded[] = [];
  const lab = new LabVivaldi(SCRIPT, async (command: string, args: string[]): Promise<string> => {
    calls.push({ command, args });
    return '{}';
  });

  await lab.deploy('stable', BUILD, DEPLOY);

  assert.deepEqual(calls, [{
    command: 'python3',
    args: [
      SCRIPT,
      'deploy',
      '--channel',
      'stable',
      '--lab-dir',
      BUILD.labDir,
      '--version',
      BUILD.vivaldiVersion,
      '--dist',
      DEPLOY.dist,
      '--payload-version',
      DEPLOY.payloadVersion,
    ],
  }]);
});

test('deploy reports the message of a failed lab.py', async () => {
  const failure = Object.assign(new Error('command failed'), { stderr: '  dist/ does not exist\n' });
  const lab = new LabVivaldi(SCRIPT, async (): Promise<never> => {
    throw failure;
  });

  await assert.rejects(lab.deploy('stable', BUILD, DEPLOY), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'dist/ does not exist');
    assert.equal(error.cause, failure);
    return true;
  });
});
