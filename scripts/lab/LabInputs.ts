import type { Channel } from '../watch/IssueText.js';

export interface LabInputValues {
  ref: string;
  channel: Channel;
  version: string | null;
  only: string[];
  repeat: number;
  full: boolean;
  compare: boolean;
}

export type RawInputs = Readonly<Record<string, string | undefined>>;

export class LabInputError extends Error {}

const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const WHOLE_NUMBER = /^\d+$/;
const VERSION_PATTERN = /^\d+(\.\d+){1,4}$/;
const VERSION_RULE = 'must be a Vivaldi version like 8.3.4191.59';
const CHANNELS: readonly Channel[] = ['stable', 'snapshot'];
const MAX_REPEAT = 10;
const SEPARATOR = ';';
const REPEAT_RULE = `must be a whole number from 1 to ${MAX_REPEAT}`;
const BOOLEAN_RULE = 'must be true or false';

type Check<T> = (text: string) => T | null;

interface Rule<T> {
  name: string;
  fallback: string;
  check: Check<T>;
  text: string;
}

class Problems {
  public readonly lines: string[] = [];
  #raw: RawInputs;

  constructor(raw: RawInputs) {
    this.#raw = raw;
  }

  public read<T>({ name, fallback, check, text: rule }: Rule<T>): T | null {
    const text = this.#raw[name] || fallback;
    const value = check(text);
    if (value === null) {
      this.lines.push(`Input "${name}" ${rule}, got "${text}".`);
    }
    return value;
  }
}

const refOf: Check<string> = (text) => (REF_PATTERN.test(text) && !text.includes('..') ? text : null);
const channelOf: Check<Channel> = (text) => CHANNELS.find((channel) => channel === text) ?? null;
const versionOf: Check<string> = (text) => (VERSION_PATTERN.test(text) ? text : null);
const booleanOf: Check<boolean> = (text) => (text === 'true' || text === 'false' ? text === 'true' : null);

const repeatOf: Check<number> = (text) => {
  const value = WHOLE_NUMBER.test(text) ? Number(text) : 0;
  return value >= 1 && value <= MAX_REPEAT ? value : null;
};

function pinnedOf(problems: Problems, raw: RawInputs): string | null {
  return raw['version'] ? problems.read({ name: 'version', fallback: '', check: versionOf, text: VERSION_RULE }) : null;
}

function selectionOf(text: string): string[] {
  const entries = text.split(SEPARATOR).map((entry) => entry.trim()).filter((entry) => entry !== '');
  return [...new Set(entries)];
}

export class LabInputs {
  /**
   * Checks the inputs of a dispatched lab run, as the workflow passes them through the environment.
   *
   * @param raw The inputs `ref`, `channel`, `version`, `only`, `repeat`, `full` and `compare` as strings; an empty or
   * missing value takes its default.
   * @returns The checked inputs; `only` split at semicolons into trimmed entries without duplicates.
   * @throws {LabInputError} With one line per wrong input, each naming the input.
   */
  public static parse(raw: RawInputs): LabInputValues {
    const problems = new Problems(raw);
    const ref = problems.read({ name: 'ref', fallback: '', check: refOf, text: 'must name a branch, tag or commit' });
    const channel = problems.read({ name: 'channel', fallback: 'stable', check: channelOf, text: 'must be stable or snapshot' });
    const repeat = problems.read({ name: 'repeat', fallback: '1', check: repeatOf, text: REPEAT_RULE });
    const full = problems.read({ name: 'full', fallback: 'false', check: booleanOf, text: BOOLEAN_RULE });
    const compare = problems.read({ name: 'compare', fallback: 'false', check: booleanOf, text: BOOLEAN_RULE });
    const version = pinnedOf(problems, raw);
    if (problems.lines.length > 0 || ref === null || channel === null || repeat === null || full === null || compare === null) {
      throw new LabInputError(problems.lines.join('\n'));
    }
    return { ref, channel, version, only: selectionOf(raw['only'] ?? ''), repeat, full, compare };
  }
}
