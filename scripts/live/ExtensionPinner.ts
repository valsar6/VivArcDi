import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { quoteForJavaScriptSource } from './JavaScriptSource.js';

export interface PageEvaluator {
  evaluate<T>(expression: string): Promise<T>;
}

export interface PinWait {
  now(): number;
  sleep(ms: number): Promise<void>;
  limitMs?: number;
}

type PinState = { state: 'pinned' } | { state: 'unsupported' } | { state: 'waiting'; missing?: string[] };

interface Blocked {
  names: string[];
  reason: string;
}

const LIMIT_MS = 10_000;
const POLL_MS = 100;
const UNPINNED_NOTE = 'extensions are not pinned: popups open from the page';
const CLOCK: PinWait = { now: () => Date.now(), sleep: (ms) => sleep(ms) };

function pinExpression(names: string[]): string {
  const wanted = names.map((name) => quoteForJavaScriptSource(name)).join(', ');
  return `(async () => {
    const utils = globalThis.vivaldi?.extensionActionUtils;
    if (!utils) return { state: 'waiting' };
    if (typeof utils.setOnToolbar !== 'function') return { state: 'unsupported' };
    const listed = await new Promise((resolve) => utils.getToolbarExtensions(resolve));
    const wanted = [${wanted}];
    const missing = wanted.filter((name) => !listed.some((extension) => extension.name === name));
    if (missing.length > 0) return { state: 'waiting', missing };
    for (const extension of listed.filter(({ name }) => wanted.includes(name))) {
      await utils.setOnToolbar(extension.id, true);
    }
    return { state: 'pinned' };
  })()`;
}

export class ExtensionPinner {
  #names: string[];
  #wait: PinWait;
  #log: (message: string) => void;
  #note: (text: string) => void;

  /**
   * Pins the extensions loaded in the lab to the toolbar of its profile; no other extension is pinned.
   *
   * @param names The manifest names of the loaded extensions.
   * @param wait The clock of the retries; a fake in tests.
   * @param log Where the outcome is written, the standard error by default.
   * @param note Where a limit of the lab is reported for the run report, nowhere by default.
   */
  constructor(
    names: string[],
    wait: PinWait = CLOCK,
    log: (message: string) => void = (message) => console.warn(message),
    note: (text: string) => void = () => undefined,
  ) {
    this.#names = names;
    this.#wait = wait;
    this.#log = log;
    this.#note = note;
  }

  /**
   * @param directories The directories of unpacked extensions.
   * @returns The name in the manifest of each of them.
   * @throws {Error} When a `manifest.json` cannot be read or has no `name`.
   */
  public static namesOf(directories: string[]): string[] {
    return directories.map((directory) => {
      const path = join(directory, 'manifest.json');
      const { name } = JSON.parse(readFileSync(path, 'utf8')) as { name?: unknown };
      if (typeof name !== 'string' || name === '') {
        throw new Error(`The manifest ${path} has no name`);
      }
      return name;
    });
  }

  /**
   * Retries until Vivaldi lists every loaded extension, then pins them. It never throws: what stops
   * the pin is logged and the run goes on.
   *
   * @param page Evaluates expressions in window.html.
   */
  public async pin(page: PageEvaluator): Promise<void> {
    if (this.#names.length === 0) {
      return;
    }
    const expression = pinExpression(this.#names);
    const deadline = this.#wait.now() + (this.#wait.limitMs ?? LIMIT_MS);
    let blocked = await this.#attempt(page, expression);
    while (blocked !== null && this.#wait.now() < deadline) {
      await this.#wait.sleep(POLL_MS);
      blocked = await this.#attempt(page, expression);
    }
    if (blocked !== null) {
      this.#log(`Could not pin to the toolbar ${blocked.names.join(', ')}: ${blocked.reason}; the checks run anyway`);
    }
  }

  #report(state: 'pinned' | 'unsupported'): void {
    if (state === 'pinned') {
      this.#log(`Pinned to the toolbar: ${this.#names.join(', ')}`);
      return;
    }
    this.#log('Vivaldi has no setOnToolbar: the extensions are not pinned');
    this.#note(UNPINNED_NOTE);
  }

  async #attempt(page: PageEvaluator, expression: string): Promise<Blocked | null> {
    try {
      const result = await page.evaluate<PinState>(expression);
      if (result.state === 'waiting') {
        return result.missing === undefined
          ? { names: this.#names, reason: 'no extensionActionUtils' }
          : { names: result.missing, reason: 'not listed by Vivaldi' };
      }
      this.#report(result.state);
      return null;
    } catch (error) {
      return { names: this.#names, reason: error instanceof Error ? error.message : String(error) };
    }
  }
}
