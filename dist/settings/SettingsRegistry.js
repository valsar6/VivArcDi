class SettingsRegistry {
  #entries = [];
  #logger;
  /**
   * Holds the sections of the settings page in registration order.
   *
   * @param logger Receives the warning for a refused section.
   */
  constructor(logger) {
    this.#logger = logger;
  }
  /**
   * Adds a section after the ones already registered; a second section with the same id is refused.
   *
   * @param section The section to add.
   */
  register(section) {
    if (this.#entries.some((known) => "id" in known && known.id === section.id)) {
      this.#logger.warn(`section "${section.id}" is already registered`);
      return;
    }
    this.#entries.push(section);
  }
  /**
   * Keeps the next place for a section that is not known yet.
   *
   * @param section The tab, and the section when it arrives.
   */
  expect(section) {
    this.#entries.push(section);
  }
  /**
   * @returns The registered and the expected sections, in registration order.
   */
  entries() {
    return [...this.#entries];
  }
}
export {
  SettingsRegistry
};
