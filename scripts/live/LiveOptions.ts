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
   * The flags of the lab Vivaldi: the throttling of occluded and background windows is off, as in the manual
   * lab, so the interface keeps animating and answering while the window is not focused; then `--no-sandbox`
   * when asked, and one `--load-extension` with the directories joined by a comma, as Chromium expects.
   *
   * @param options The parsed options.
   * @param noSandbox Whether this launch runs without the sandbox, on top of the options.
   * @param platform The platform to build the flags for; on macOS the Sparkle update check is switched off,
   *   on Windows the native occlusion calculation is switched off.
   * @returns The flags.
   */
  public static launchFlags(options: Options, noSandbox: boolean, platform: NodeJS.Platform = process.platform): string[] {
    const flags = [
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--lang=en-US',
    ];
    if (platform === 'win32') {
      flags.push('--disable-features=CalculateNativeWinOcclusion');
    }
    if (noSandbox) {
      flags.push('--no-sandbox');
    }
    if (options.extensions.length > 0) {
      flags.push(`--load-extension=${options.extensions.join(',')}`);
    }
    if (platform === 'darwin') {
      flags.push('-SUEnableAutomaticChecks', 'NO');
    }
    return flags;
  }

  static #existing(directory: string): string {
    const path = resolve(directory);
    if (!existsSync(path)) {
      throw new Error(`The extension directory ${path} does not exist`);
    }
    return path;
  }
}
