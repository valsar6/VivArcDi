import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const WORKFLOWS = join(process.cwd(), '.github', 'workflows');
const JOB_KEY = /^ {2}[\w-]+:\s*$/;

export class WorkflowFile {
  #lines: string[];

  /**
   * A workflow read as text, so a test can look at one job without a YAML parser.
   *
   * @param name The file name inside `.github/workflows`.
   */
  constructor(name: string) {
    this.#lines = readFileSync(join(WORKFLOWS, name), 'utf8').split('\n');
  }

  /**
   * @param name The job key.
   * @returns The lines of that job, from its key to the line before the next job.
   */
  public job(name: string): string {
    const start = this.#lines.findIndex((line) => line === `  ${name}:`);
    if (start === -1) {
      throw new Error(`The workflow has no job "${name}"`);
    }
    const next = this.#lines.findIndex((line, index) => index > start && JOB_KEY.test(line));
    return this.#lines.slice(start, next === -1 ? undefined : next).join('\n');
  }

  /**
   * @returns The whole file.
   */
  public text(): string {
    return this.#lines.join('\n');
  }
}
