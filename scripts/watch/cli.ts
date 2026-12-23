import { appendFile, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { CheckResult } from '../live/Report.js';
import { AptIndex } from './AptIndex.js';
import type { Fetch } from './AptIndex.js';
import { runCommand } from './CommandRunner.js';
import type { Channel } from './IssueText.js';
import { IssueTracker } from './IssueTracker.js';
import { LiveHarness } from './LiveHarness.js';
import { dpkgUnpacker, PackageFetcher } from './PackageFetcher.js';
import { TriageCommand } from './TriageCommand.js';
import { VerifyCommand } from './VerifyCommand.js';
import { WatchRun } from './WatchRun.js';
import type { WatchParts } from './WatchRun.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LIVE_REPORT = join(ROOT, 'build', 'live');

function fetchUntil(signal: AbortSignal): Fetch {
  return (url) => fetch(url, { signal });
}

async function readReport(): Promise<{ results: CheckResult[] } | null> {
  try {
    return JSON.parse(await readFile(join(LIVE_REPORT, 'report.json'), 'utf8')) as { results: CheckResult[] };
  } catch {
    return null;
  }
}

function runUrl(env: NodeJS.ProcessEnv): string {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: run } = env;
  return server && repository && run ? `${server}/${repository}/actions/runs/${run}` : 'a local run';
}

function reporter(env: NodeJS.ProcessEnv, issues: boolean): WatchParts['report'] {
  const { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: token } = env;
  if (!issues || !repository || !token) {
    return () => Promise.resolve('issues disabled');
  }
  const tracker = new IssueTracker(repository, token);
  return (result) => tracker.report(result);
}

function parts(env: NodeJS.ProcessEnv, issues: boolean): WatchParts {
  const summaryFile = env['GITHUB_STEP_SUMMARY'];
  const harness = new LiveHarness({ command: 'npm', args: ['run', '-s', 'live', '--'], cwd: ROOT, reportDir: LIVE_REPORT });
  return {
    index: (signal) => AptIndex.download(fetchUntil(signal)),
    fetchPackage: (entry, folder, signal) => new PackageFetcher(fetchUntil(signal), dpkgUnpacker(signal)).fetch(entry, folder),
    runLive: (args, signal) => harness.run(args, signal),
    readReport,
    report: reporter(env, issues),
    summary: async (markdown) => (summaryFile ? appendFile(summaryFile, markdown) : console.log(markdown)),
    runUrl: runUrl(env),
    workDir: join(ROOT, 'build', 'watch'),
  };
}

async function dependencies(channel: Channel): Promise<string> {
  const entry = (await AptIndex.download()).newest(`vivaldi-${channel}`);
  return entry.depends;
}

function triage(args: string[]): Promise<number> {
  const log = (line: string): void => console.log(line);
  return TriageCommand.run(args, { run: runCommand, log, env: process.env, home: homedir(), root: ROOT });
}

function verify(args: string[]): Promise<number> {
  const log = (line: string): void => console.log(line);
  return VerifyCommand.run(args, { run: runCommand, log, env: process.env, home: homedir() });
}

async function main(argv: string[]): Promise<number> {
  if (argv[0] === 'verify') {
    return verify(argv.slice(1));
  }
  if (argv[0] === 'triage') {
    return triage(argv.slice(1));
  }
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { channel: { type: 'string', default: 'snapshot' }, 'no-issues': { type: 'boolean', default: false } },
  });
  const channel: Channel = values.channel === 'stable' ? 'stable' : 'snapshot';
  if (positionals[0] === 'deps') {
    console.log(await dependencies(channel));
    return 0;
  }
  if (positionals[0] === 'run') {
    const { result, action } = await new WatchRun(parts(process.env, !values['no-issues'])).run(channel);
    const output = process.env['GITHUB_OUTPUT'];
    if (output) {
      await appendFile(output, `version=${result.version}\noutcome=${result.outcome}\n`);
    }
    console.log(`Vivaldi ${channel} ${result.version}: ${result.outcome}, ${action}`);
    return 0;
  }
  console.error('Usage: watch deps|run --channel snapshot|stable [--no-issues] | triage|verify [--issue <n>] [--limit <n>] [--dry-run]; deps prints the Depends field for apt-get satisfy');
  return 2;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
