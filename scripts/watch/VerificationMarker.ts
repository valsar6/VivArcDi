export type VerificationOutcome = 'pass' | 'reproduced';

const CLOSING_MARKER = /<!-- vivarcdi-verify: fingerprint=([0-9a-f]{64}) outcome=(pass|reproduced) -->\s*$/;

export class VerificationMarker {
  /**
   * @param fingerprint The fingerprint of the verified failing checks.
   * @param outcome What the verification found.
   * @returns The HTML comment that ends a verification comment of those checks.
   */
  public static marker(fingerprint: string, outcome: VerificationOutcome): string {
    return `<!-- vivarcdi-verify: fingerprint=${fingerprint} outcome=${outcome} -->`;
  }

  /**
   * @param comments The comments of an issue.
   * @param fingerprint A fingerprint of failing checks.
   * @returns The outcomes of the comments that end with a marker of that fingerprint; a marker quoted
   * inside another text does not count.
   */
  public static findIn(comments: Array<{ body: string }>, fingerprint: string): VerificationOutcome[] {
    return comments.flatMap((comment) => {
      const [, found, outcome] = CLOSING_MARKER.exec(comment.body) ?? [];
      return found === fingerprint ? [outcome as VerificationOutcome] : [];
    });
  }
}
