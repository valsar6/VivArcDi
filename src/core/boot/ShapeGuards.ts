import type { Logger } from '../support/Logger.js';

/** A check of Vivaldi's interface that the shared code registers with the boot (spec 070). */
export interface ShapeProbe {
  /** The key that dedupes the probe; a second probe with the same name replaces the first. */
  readonly name: string;
  /** What the probe looks for, shown when it fails. */
  readonly expects: string;
  /** @returns Whether the interface is still what the code expects; never throws. */
  holds(): boolean;
}

/** A probe that failed, as reported by the boot. */
export interface ShapeFinding {
  /** The name of the probe that failed. */
  readonly name: string;
  /** What the probe looked for. */
  readonly expects: string;
}

/** The narrow part of `ShapeGuards` that modules and shared code may use. */
export interface ShapeBoard {
  /**
   * @param probe The check to run once at the end of the start.
   */
  add(probe: ShapeProbe): void;
  /**
   * Logs a change of Vivaldi's interface once per key, until the window reloads.
   *
   * @param key What identifies the warning for the session.
   * @param expects What is missing.
   */
  report(key: string, expects: string): void;
}

export class ShapeGuards implements ShapeBoard {
  #logger: Pick<Logger, 'warn'>;
  #probes = new Map<string, ShapeProbe>();
  #reported = new Set<string>();

  /**
   * Holds the checks of Vivaldi's interface that the boot runs once and reports, and the
   * first-use channel that logs a warning once per key.
   *
   * @param logger The logger of the boot, tagged `VivArcDi:boot`.
   */
  constructor(logger: Pick<Logger, 'warn'>) {
    this.#logger = logger;
  }

  public add(probe: ShapeProbe): void {
    this.#probes.set(probe.name, probe);
  }

  public report(key: string, expects: string): void {
    if (this.#reported.has(key)) {
      return;
    }
    this.#reported.add(key);
    this.#logger.warn(`Vivaldi UI shape: ${expects}`);
  }

  /**
   * Runs every probe once, in the order it was registered.
   *
   * @returns One finding per probe that returned false or threw; never throws.
   */
  public run(): ShapeFinding[] {
    const findings: ShapeFinding[] = [];
    for (const probe of this.#probes.values()) {
      if (!ShapeGuards.#holds(probe)) {
        findings.push({ name: probe.name, expects: probe.expects });
      }
    }
    return findings;
  }

  static #holds(probe: ShapeProbe): boolean {
    try {
      return probe.holds();
    } catch {
      return false;
    }
  }
}
