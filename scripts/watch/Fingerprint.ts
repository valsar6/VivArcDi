import { createHash } from 'node:crypto';

const MARKER = /<!-- vivarcdi-triage: fingerprint=([0-9a-f]{64}) -->/g;

export class Fingerprint {
  /**
   * @param names The names of the failing checks, in any order.
   * @returns The SHA-256 of the sorted names, each followed by a newline.
   */
  public static of(names: string[]): string {
    return createHash('sha256')
      .update([...names].sort().map((name) => `${name}\n`).join(''))
      .digest('hex');
  }

  /**
   * @param fingerprint A fingerprint of failing checks.
   * @returns The HTML comment that marks a triage comment of those checks.
   */
  public static marker(fingerprint: string): string {
    return `<!-- vivarcdi-triage: fingerprint=${fingerprint} -->`;
  }

  /**
   * @param comments The comments of an issue, by any author.
   * @returns The fingerprints their triage markers name.
   */
  public static findIn(comments: Array<{ body: string }>): string[] {
    return comments.flatMap((comment) => [...comment.body.matchAll(MARKER)].map((match) => match[1] ?? ''));
  }
}
