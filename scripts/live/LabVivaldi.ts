import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export interface LabBuild {
  executable: string;
  vivaldiVersion: string;
  resourcesDir: string;
  labDir: string;
  notes?: string[];
}

export interface LabOptions {
  channel: 'stable' | 'snapshot';
  vivaldiRoot?: string;
  vivaldiVersion?: string;
}

export interface LabDeploy {
  dist: string;
  payloadVersion: string;
}

export type CommandRunner = (command: string, args: string[]) => Promise<string>;

const runCommand: CommandRunner = async (command, args) => (await promisify(execFile)(command, args)).stdout;

export class LabVivaldi {
  #script: string;
  #run: CommandRunner;

  /**
   * Prepares the lab copy of Vivaldi through `scripts/live/lab.py`, which reuses the installer.
   *
   * @param script Path of `lab.py`.
   * @param run Runs a command and returns its output; a fake in tests.
   */
  constructor(script: string, run: CommandRunner = runCommand) {
    this.#script = script;
    this.#run = run;
  }

  /**
   * @param options Channel and, for another build, its root folder and, if dpkg does not know it, its version.
   * @returns The patched lab copy.
   * @throws {Error} When `lab.py` fails, with its message.
   */
  public async prepare(options: LabOptions): Promise<LabBuild> {
    const args = [this.#script, 'prepare', '--channel', options.channel];
    if (options.vivaldiRoot !== undefined) {
      args.push('--vivaldi', options.vivaldiRoot);
    }
    if (options.vivaldiVersion !== undefined) {
      args.push('--version', options.vivaldiVersion);
    }
    try {
      return JSON.parse(await this.#run('python3', args)) as LabBuild;
    } catch (error) {
      this.#report(error);
    }
  }

  /**
   * Deploys the built payload into the lab copy `prepare` returned, through `scripts/live/lab.py`.
   *
   * @param channel The channel of the prepared copy.
   * @param build The copy `prepare` returned.
   * @param deploy The working tree's `dist/` and the payload version for `build.json`.
   * @throws {Error} When `lab.py` fails, with its message.
   */
  public async deploy(channel: LabOptions['channel'], build: LabBuild, deploy: LabDeploy): Promise<void> {
    const args = [
      this.#script,
      'deploy',
      '--channel',
      channel,
      '--lab-dir',
      build.labDir,
      '--version',
      build.vivaldiVersion,
      '--dist',
      deploy.dist,
      '--payload-version',
      deploy.payloadVersion,
    ];
    try {
      await this.#run('python3', args);
    } catch (error) {
      this.#report(error);
    }
  }

  #report(error: unknown): never {
    const stderr = (error as { stderr?: string }).stderr?.trim();
    throw new Error(stderr || String(error), { cause: error });
  }
}
