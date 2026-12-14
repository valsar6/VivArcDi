import { realpathSync } from 'node:fs';
import { appendFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { CheckResult } from '../live/Report.js';
import type { Fetch } from '../watch/AptIndex.js';
import { LiveHarness } from '../watch/LiveHarness.js';
import { dpkgUnpacker, PackageFetcher } from '../watch/PackageFetcher.js';
import { GitSources } from './GitSources.js';
import { LabCommands } from './LabCommands.js';
import type { LabIo } from './LabCommands.js';
import { LabJob } from './LabJob.js';
import type { LabJobParts } from './LabJob.js';
import type { LabPlan, RunOutcome } from './LabPlan.js';
import { PullRequestComment } from './PullRequestComment.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WORK_DIR = join(ROOT, 'build', 'lab');
const USAGE = [
  'Usage: lab plan | run --job <id> --subject <dir> --out <dir> | gate --runs <dir>',
  'summary --runs <dir> --out <file> | comment --pr <number> --body <file>; inputs come from LAB_* variables',
].join(' | ');

interface Options {
  job?: string;
  subject?: string;
  out?: string;
  runs?: string;
  pr?: string;
  body?: string;
}

const env = process.env;

const io: LabIo = {
  output: async (key, value) => (env['GITHUB_OUTPUT'] ? appendFile(env['GITHUB_OUTPUT'], `${key}=${value}\n`) : console.log(`${key}=${value}`)),
  summary: async (markdown) => (env['GITHUB_STEP_SUMMARY'] ? appendFile(env['GITHUB_STEP_SUMMARY'], markdown) : console.log(markdown)),
  error: (line) => console.log(line),
};

function fetchUntil(signal: AbortSignal): Fetch {
  return (url) => fetch(url, { signal });
}

/**
 * The Vivaldi folder `lab.py --vivaldi` reads on Windows, where the job already installed it.
 *
 * @param platform The process platform, `win32` on Windows.
 * @param env The process environment, which may carry `LOCALAPPDATA`.
 * @param home The home folder, read when `LOCALAPPDATA` is not set.
 * @returns The folder to read instead of downloading a package, or `null` off Windows.
 */
export function labVivaldiRoot(platform: NodeJS.Platform, env: NodeJS.ProcessEnv, home: string): string | null {
  if (platform !== 'win32') {
    return null;
  }
  return env['LOCALAPPDATA'] ?? join(home, 'AppData', 'Local');
}

function planOf(): LabPlan {
  return JSON.parse(env['LAB_PLAN'] ?? '') as LabPlan;
}

function runUrl(): string {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: run } = env;
  return server && repository && run ? `${server}/${repository}/actions/runs/${run}` : 'a local run';
}

async function readReport(report: string): Promise<{ results: CheckResult[] } | null> {
  const text = await readFile(join(report, 'report.json'), 'utf8').catch(() => null);
  return text === null ? null : (JSON.parse(text) as { results: CheckResult[] });
}

async function saveRun(report: string, folder: string, outcome: RunOutcome): Promise<void> {
  await rm(folder, { recursive: true, force: true });
  await cp(report, folder, { recursive: true }).catch(() => mkdir(folder, { recursive: true }));
  await writeFile(join(folder, 'outcome.json'), JSON.stringify(outcome, null, 2));
}

function jobParts(subject: string, out: string): LabJobParts {
  const report = join(subject, 'build', 'live');
  const harness = new LiveHarness({ command: 'npm', args: ['run', '-s', 'live', '--'], cwd: subject, reportDir: report });
  return {
    fetchPackage: async (entry, folder, signal): Promise<string> => {
      const root = labVivaldiRoot(process.platform, env, homedir());
      return root ?? (await new PackageFetcher(fetchUntil(signal), dpkgUnpacker(signal)).fetch(entry, folder));
    },
    runLive: (args, signal) => harness.run(args, signal),
    readReport: () => readReport(report),
    saveRun: (position, outcome) => saveRun(report, join(out, String(position)), outcome),
    output: (key, value) => io.output(key, value),
    workDir: WORK_DIR,
  };
}

async function run({ job, subject, out }: Options): Promise<number> {
  if (!job || !subject || !out) {
    return usage();
  }
  await new LabJob(jobParts(resolve(subject), resolve(out))).run(planOf(), job);
  return 0;
}

async function summary(commands: LabCommands, { runs, out }: Options): Promise<number> {
  if (!runs || !out) {
    return usage();
  }
  return commands.summary(planOf(), { runs, out, mainNeeded: env['LAB_MAIN_NEEDED'] !== 'false', runUrl: runUrl() });
}

async function comment(options: Options): Promise<number> {
  const { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: token } = env;
  const number = Number(options.pr);
  if (!repository || !token || !Number.isInteger(number) || options.body === undefined) {
    return usage();
  }
  console.log(await new PullRequestComment(repository, token).write(number, await readFile(options.body, 'utf8')));
  return 0;
}

function usage(): number {
  console.error(USAGE);
  return 2;
}

async function main(argv: string[]): Promise<number> {
  const { positionals, values: options } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { job: { type: 'string' }, subject: { type: 'string' }, out: { type: 'string' }, runs: { type: 'string' }, pr: { type: 'string' }, body: { type: 'string' } },
  });
  const commands = new LabCommands(new GitSources(ROOT, WORK_DIR), io);
  const handlers: Record<string, (options: Options) => Promise<number>> = {
    plan: () => commands.plan(env),
    run,
    gate: async ({ runs }) => (runs ? commands.gate(planOf(), runs) : usage()),
    summary: (o) => summary(commands, o),
    comment,
  };
  const handler = positionals[0] === undefined ? undefined : handlers[positionals[0]];
  return handler === undefined ? usage() : handler(options);
}

function isEntry(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
}

if (isEntry()) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
