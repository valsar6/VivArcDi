import { join } from 'node:path';
import { RUN_FAILURE } from '../live/LiveRun.js';
import type { CheckResult } from '../live/Report.js';
import type { AptIndex, PackageEntry } from './AptIndex.js';
import { upstreamVersion } from './DebianVersion.js';
import { IssueText } from './IssueText.js';
import type { Channel, Failure, WatchResult } from './IssueText.js';
import { watchLiveArgs } from './LiveArgs.js';

export const TIME_LIMIT_MINUTES = 30;

const MS_PER_MINUTE = 60_000;

export interface WatchParts {
  index(signal: AbortSignal): Promise<AptIndex>;
  fetchPackage(entry: PackageEntry, folder: string, signal: AbortSignal): Promise<string>;
  runLive(args: string[], signal: AbortSignal): Promise<void>;
  readReport(): Promise<{ results: CheckResult[] } | null>;
  report(result: WatchResult): Promise<string>;
  summary(markdown: string): Promise<void>;
  runUrl: string;
  workDir: string;
}

const UNKNOWN = 'unknown';

type Stage = 'apt index' | 'download' | 'live checks';

interface Progress {
  version: string;
  stage: Stage;
}

class InfrastructureFailure extends Error {}

export class WatchRun {
  #parts: WatchParts;

  /**
   * One channel of the snapshot watch: newest build, unpack, live checks, issue, job summary.
   *
   * @param parts The steps; fakes in tests.
   */
  constructor(parts: WatchParts) {
    this.#parts = parts;
  }

  /**
   * @param channel The Vivaldi channel to check.
   * @returns The result and what was done with the issues.
   * @throws {Error} When the issues cannot be updated; the job must then fail.
   */
  public async run(channel: Channel): Promise<{ result: WatchResult; action: string }> {
    const result = await this.#check(channel);
    const action = await this.#parts.report(result);
    await this.#parts.summary(`${IssueText.report(result)}\n\nIssues: ${action}\n`);
    return { result, action };
  }

  async #check(channel: Channel): Promise<WatchResult> {
    const limit = new AbortController();
    const timer = setTimeout(() => limit.abort(), TIME_LIMIT_MINUTES * MS_PER_MINUTE);
    const progress: Progress = { version: UNKNOWN, stage: 'apt index' };
    let result: WatchResult;
    try {
      result = await this.#steps(channel, progress, limit.signal);
    } catch (error) {
      const failure = { name: error instanceof InfrastructureFailure ? 'setup' : RUN_FAILURE, detail: String(error) };
      result = this.#result(channel, progress.version, 'infrastructure', { failures: [failure] });
    } finally {
      clearTimeout(timer);
    }
    return limit.signal.aborted ? this.#timedOut(channel, progress) : result;
  }

  async #steps(channel: Channel, progress: Progress, signal: AbortSignal): Promise<WatchResult> {
    const index = await this.#stage(progress, 'apt index', () => this.#parts.index(signal));
    const entry = index.newest(`vivaldi-${channel}`);
    const version = upstreamVersion(entry.version);
    progress.version = version;
    const folder = join(this.#parts.workDir, channel);
    const root = await this.#stage(progress, 'download', () => this.#parts.fetchPackage(entry, folder, signal));
    signal.throwIfAborted();
    progress.stage = 'live checks';
    await this.#parts.runLive(watchLiveArgs(channel, root, version), signal);
    return this.#classify(channel, version, await this.#parts.readReport());
  }

  async #stage<T>(progress: Progress, stage: Stage, step: () => Promise<T>): Promise<T> {
    progress.stage = stage;
    try {
      return await step();
    } catch (error) {
      throw new InfrastructureFailure(`${stage}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  #timedOut(channel: Channel, { version, stage }: Progress): WatchResult {
    const detail = `stopped at the time limit of ${TIME_LIMIT_MINUTES} min, during ${stage}`;
    return this.#result(channel, version, 'infrastructure', { failures: [{ name: 'time limit', detail }] });
  }

  #classify(channel: Channel, version: string, report: { results: CheckResult[] } | null): WatchResult {
    if (report === null) {
      return this.#result(channel, version, 'infrastructure', { failures: [{ name: RUN_FAILURE, detail: 'no report was written' }] });
    }
    const rowsOf = (wanted: CheckResult['outcome']): Failure[] =>
      report.results.filter((item) => item.outcome === wanted).map(({ name, detail }) => ({ name, detail }));
    const failures = rowsOf('fail');
    const counted = { skipped: rowsOf('skipped'), passes: rowsOf('pass').length };
    if (failures.length === 0) {
      return this.#result(channel, version, 'pass', counted);
    }
    const outcome = failures.every((item) => item.name === RUN_FAILURE) ? 'infrastructure' : 'fail';
    return this.#result(channel, version, outcome, { failures, ...counted });
  }

  #result(channel: Channel, version: string, outcome: WatchResult['outcome'], rows: Partial<Pick<WatchResult, 'failures' | 'skipped' | 'passes'>> = {}): WatchResult {
    return { channel, version, outcome, failures: [], skipped: [], passes: 0, ...rows, runUrl: this.#parts.runUrl };
  }
}
