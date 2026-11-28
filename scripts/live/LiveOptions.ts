import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { LabOptions } from './LabVivaldi.js';

export interface Options {
  only: string[];
  probe?: string;
  noSandbox: boolean;
  extensions: string[];
  lab: LabOptions;
}

export class LiveOptions {
  /**
   * Reads the command line of `npm run live`.
   *
   * @param argv The arguments after the script name.
   * @returns The options, with every `--extension` directory as an absolute path.
   * @throws {Error} When an `--extension` directory does not exist.
   */
  public static parse(argv: string[]): Options {
    const { values } = parseArgs({
      args: argv,
      options: {
        only: { type: 'string', multiple: true, default: [] },
        probe: { type: 'string' },
        vivaldi: { type: 'string' },
        channel: { type: 'string', default: 'stable' },
        'vivaldi-version': { type: 'string' },
        'no-sandbox': { type: 'boolean', default: false },
        extension: { type: 'string', multiple: true, default: [] },
      },
    });
    const lab: LabOptions = { channel: values.channel === 'snapshot' ? 'snapshot' : 'stable' };
    if (values.vivaldi !== undefined) {
      lab.vivaldiRoot = values.vivaldi;
    }
    if (values['vivaldi-version'] !== undefined) {
      lab.vivaldiVersion = values['vivaldi-version'];
    }
    const extensions = values.extension.map((directory) => LiveOptions.#existing(directory));
    const base = { only: values.only, noSandbox: values['no-sandbox'], extensions, lab };
    return values.probe === undefined ? base : { ...base, probe: values.probe };
  }

  /**
   * The extra flags of the lab Vivaldi: `--no-sandbox` when asked, and one `--load-extension` with the
   * directories joined by a comma, as Chromium expects.
   *
   * @param options The parsed options.
   * @param noSandbox Whether this launch runs without the sandbox, on top of the options.
   * @returns The flags, empty when there is nothing to add.
   */
  public static launchFlags(options: Options, noSandbox: boolean): string[] {
    const flags = noSandbox ? ['--no-sandbox'] : [];
    return options.extensions.length === 0 ? flags : [...flags, `--load-extension=${options.extensions.join(',')}`];
  }

  static #existing(directory: string): string {
    const path = resolve(directory);
    if (!existsSync(path)) {
      throw new Error(`The extension directory ${path} does not exist`);
    }
    return path;
  }
}
