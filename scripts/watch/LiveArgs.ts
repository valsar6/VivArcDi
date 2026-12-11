import type { Channel } from './IssueText.js';

export const FIXTURE_EXTENSION = 'tests/live/fixtures/extension';

/**
 * The arguments of `npm run live` that the snapshot watch and the lab workflow share.
 *
 * @param channel The Vivaldi channel.
 * @param root The unpacked package, laid out like `/`.
 * @param version The Vivaldi version of the package.
 * @returns The arguments, in the order the watch has always passed them.
 */
export function watchLiveArgs(channel: Channel, root: string, version: string): string[] {
  return ['--channel', channel, '--vivaldi', root, '--vivaldi-version', version, '--no-sandbox', '--extension', FIXTURE_EXTENSION];
}
