export type VerificationOutcome = 'pass' | 'reproduced';

export interface VerificationRecord {
  outcome: VerificationOutcome;
  commit: string;
  at: string;
}

const CLOSING_MARKER = /<!-- vivarcdi-verify: fingerprint=([0-9a-f]{64}) commit=([0-9a-f]{40}) outcome=(pass|reproduced) -->\s*$/;
const UNAVAILABLE_MARKER = /<!-- vivarcdi-verify: build=(\S+) outcome=unavailable -->\s*$/;

export class VerificationMarker {
  /**
   * @param fingerprint The fingerprint of the verified failing checks.
   * @param commit The commit the checks ran on.
   * @param outcome What the verification found.
   * @returns The HTML comment that ends a verification comment of those checks.
   */
  public static marker(fingerprint: string, commit: string, outcome: VerificationOutcome): string {
    return `<!-- vivarcdi-verify: fingerprint=${fingerprint} commit=${commit} outcome=${outcome} -->`;
  }

  /**
   * @param build A Vivaldi build, as `channel/version`.
   * @returns The HTML comment that ends the comment saying the build is no longer available.
   */
  public static unavailable(build: string): string {
    return `<!-- vivarcdi-verify: build=${build} outcome=unavailable -->`;
  }

  /**
   * @param comments The comments of an issue.
   * @param fingerprint A fingerprint of failing checks.
   * @returns The verdicts of the comments that end with a marker of that fingerprint; a marker quoted
   * inside another text does not count.
   */
  public static findIn(comments: Array<{ body: string; createdAt?: string }>, fingerprint: string): VerificationRecord[] {
    return comments.flatMap(({ body, createdAt }) => {
      const [, found, commit = '', outcome] = CLOSING_MARKER.exec(body) ?? [];
      return found === fingerprint ? [{ outcome: outcome as VerificationOutcome, commit, at: createdAt ?? '' }] : [];
    });
  }

  /**
   * @param comments The comments of an issue.
   * @param build A Vivaldi build, as `channel/version`.
   * @returns Whether a comment already says the build is no longer available.
   */
  public static saidUnavailable(comments: Array<{ body: string }>, build: string): boolean {
    return comments.some(({ body }) => UNAVAILABLE_MARKER.exec(body)?.[1] === build);
  }
}
