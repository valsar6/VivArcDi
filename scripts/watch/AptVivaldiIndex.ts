import { AptIndex } from './AptIndex.js';
import type { Fetch } from './AptIndex.js';
import { upstreamVersion } from './DebianVersion.js';
import type { Channel } from './IssueText.js';
import type { VivaldiIndex } from './VerificationTypes.js';

const DOWNLOAD_LIMIT_MS = 60_000;

const fetchWithLimit: Fetch = (url) => fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_LIMIT_MS) });

export class AptVivaldiIndex implements VivaldiIndex {
  #fetch: Fetch;

  /**
   * The builds the apt repository of Vivaldi offers: only the newest of each channel stays listed.
   *
   * @param fetchImpl Fetches a URL; a fake in tests.
   */
  constructor(fetchImpl: Fetch = fetchWithLimit) {
    this.#fetch = fetchImpl;
  }

  /**
   * @param channel The Vivaldi channel.
   * @param version The Vivaldi version.
   * @returns Whether the index, read whole, lists that version of the channel.
   * @throws {Error} When the index cannot be downloaded or lists no build of the channel at all: that says
   * nothing about the version.
   */
  public async offers(channel: Channel, version: string): Promise<boolean> {
    const index = await AptIndex.download(this.#fetch);
    const name = `vivaldi-${channel}`;
    if (upstreamVersion(index.newest(name).version) === version) {
      return true;
    }
    try {
      index.exact(name, version);
      return true;
    } catch {
      return false;
    }
  }
}
