class SettingsRegistry {
  #sections = [];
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
    if (this.#sections.some((known) => known.id === section.id)) {
      this.#logger.warn(`section "${section.id}" is already registered`);
      return;
    }
    this.#sections.push(section);
  }
  /**
   * @returns The registered sections, in registration order.
   */
  sections() {
    return [...this.#sections];
  }
}
export {
  SettingsRegistry
};
