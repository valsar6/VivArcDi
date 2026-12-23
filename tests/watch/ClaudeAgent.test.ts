import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClaudeAgent } from '../../scripts/watch/ClaudeAgent.js';
import { runCommand } from '../../scripts/watch/CommandRunner.js';
import type { CommandOptions, CommandRunner } from '../../scripts/watch/CommandRunner.js';
import { TriagePrompt } from '../../scripts/watch/TriagePrompt.js';
import { triageRequest } from './fakes.js';

interface Run {
  command: string;
  args: string[];
  options: CommandOptions;
}

function recording(reply: string): { runs: Run[]; run: CommandRunner } {
  const runs: Run[] = [];
  return {
    runs,
    run: async (command, args, options = {}): Promise<string> => {
      runs.push({ command, args, options });
      return reply;
    },
  };
}

function after(args: string[], flag: string): string[] {
  const rest = args.slice(args.indexOf(flag) + 1);
  const end = rest.findIndex((arg) => arg.startsWith('--'));
  return end === -1 ? rest : rest.slice(0, end);
}

test('bounds the pass to sonnet, a budget and the three folders', () => {
  const args = ClaudeAgent.args(triageRequest());
  assert.equal(args[0], '-p');
  assert.deepEqual(after(args, '--model'), ['sonnet']);
  assert.deepEqual(after(args, '--max-budget-usd'), ['1']);
  assert.deepEqual(after(args, '--add-dir'), ['/cache/640-50278853519', '/cache/src-a', '/cache/src-main']);
  assert.deepEqual(after(ClaudeAgent.args(triageRequest(), 2.5), '--max-budget-usd'), ['2.5']);
});

test('offers no editing tool and no tool of an MCP server', () => {
  const args = ClaudeAgent.args(triageRequest());
  assert.deepEqual(after(args, '--tools'), ['Read', 'Grep', 'Glob', 'Bash']);
  assert.ok(args.includes('--strict-mcp-config'));
});

test('loads no settings, so that no allow rule of the operator reaches the pass', () => {
  const args = ClaudeAgent.args(triageRequest());
  assert.ok(args.includes('--restricted'));
  assert.ok(args.includes('--safe-mode'));
  assert.ok(!args.includes('--settings'));
});

test('pre-approves only the gh reads, so that the file tools stay in the three folders', () => {
  assert.deepEqual(after(ClaudeAgent.args(triageRequest()), '--allowedTools'), [
    'Bash(gh issue view:*)',
    'Bash(gh issue list:*)',
    'Bash(gh run view:*)',
  ]);
});

test('sends the prompt on stdin from the commit folder', async () => {
  const { runs, run } = recording('the triage');
  const signal = new AbortController().signal;
  assert.equal(await new ClaudeAgent(run, 3).run(triageRequest(), signal), 'the triage');
  const [spawned] = runs;
  assert.equal(spawned?.command, 'claude');
  assert.deepEqual(spawned?.args, ClaudeAgent.args(triageRequest(), 3));
  assert.deepEqual(spawned?.options, { cwd: '/cache/src-a', input: TriagePrompt.build(triageRequest()), signal });
});

test('stops the pass when the time limit aborts it', async () => {
  const hanging: CommandRunner = (_command, _args, options) =>
    new Promise((_resolve, reject) => options?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  const controller = new AbortController();
  const pass = new ClaudeAgent(hanging).run(triageRequest(), controller.signal);
  controller.abort();
  await assert.rejects(pass, /aborted/);
});

test('treats an empty reply as an error', async () => {
  await assert.rejects(new ClaudeAgent(recording(' \n').run).run(triageRequest(), new AbortController().signal), /empty reply/);
});

test('runs a command without a shell and feeds its standard input', async () => {
  const echo = 'process.stdin.pipe(process.stdout); process.stdout.write(process.argv[1] + " ")';
  assert.equal(await runCommand(process.execPath, ['-e', echo, '$HOME'], { input: 'in' }), '$HOME in');
});
