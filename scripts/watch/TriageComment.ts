import { Fingerprint } from './Fingerprint.js';

const MAX_TEXT = 60_000;
const CUT_NOTE = '(cut: the reply was longer than a GitHub comment)';
const SHORT_SHA = 7;
const HEX_SHA = /^[0-9a-f]+$/;

export type PrivatePath = readonly [path: string, placeholder: string];

export interface CommentContent {
  runUrl: string;
  sha: string;
  fingerprint: string;
  text: string;
  privatePaths: PrivatePath[];
}

export class TriageComment {
  /**
   * @param content The agent reply, the run it reads, its fingerprint and the local paths to hide.
   * @returns The body of the triage comment, marker first.
   */
  public static build(content: CommentContent): string {
    const commit = HEX_SHA.test(content.sha) ? content.sha.slice(0, SHORT_SHA) : content.sha;
    return [
      Fingerprint.marker(content.fingerprint),
      '',
      '### Agent triage',
      '',
      TriageComment.#cut(TriageComment.#hide(content.text, content.privatePaths)),
      '',
      `_Run: ${content.runUrl} · commit ${commit} · fingerprint ${content.fingerprint}_`,
    ].join('\n');
  }

  static #hide(text: string, paths: PrivatePath[]): string {
    return [...paths]
      .sort(([left], [right]) => right.length - left.length)
      .reduce((hidden, [path, placeholder]) => hidden.replaceAll(path, placeholder), text);
  }

  static #cut(text: string): string {
    return text.length <= MAX_TEXT ? text : `${text.slice(0, MAX_TEXT)}\n${CUT_NOTE}`;
  }
}
