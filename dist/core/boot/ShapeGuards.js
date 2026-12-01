class ShapeGuards {
  #logger;
  #probes = /* @__PURE__ */ new Map();
  #reported = /* @__PURE__ */ new Set();
  /**
   * Holds the checks of Vivaldi's interface that the boot runs once and reports, and the
   * first-use channel that logs a warning once per key.
   *
   * @param logger The logger of the boot, tagged `VivArcDi:boot`.
   */
  constructor(logger) {
    this.#logger = logger;
  }
  add(probe) {
    this.#probes.set(probe.name, probe);
  }
  report(key, expects) {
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
  run() {
    const findings = [];
    for (const probe of this.#probes.values()) {
      if (!ShapeGuards.#holds(probe)) {
        findings.push({ name: probe.name, expects: probe.expects });
      }
    }
    return findings;
  }
  static #holds(probe) {
    try {
      return probe.holds();
    } catch {
      return false;
    }
  }
}
export {
  ShapeGuards
};
