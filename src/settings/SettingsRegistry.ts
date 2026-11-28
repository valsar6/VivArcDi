import type { Logger } from '../core/support/Logger.js';
import type { SettingsSection } from './SettingsSection.js';

export class SettingsRegistry {
  #sections: SettingsSection[] = [];
  #logger: Logger;

  /**
   * Holds the sections of the settings page in registration order.
   *
   * @param logger Receives the warning for a refused section.
   */
  constructor(logger: Logger) {
    this.#logger = logger;
  }

  /**
   * Adds a section after the ones already registered; a second section with the same id is refused.
   *
   * @param section The section to add.
   */
  public register(section: SettingsSection): void {
    if (this.#sections.some((known) => known.id === section.id)) {
      this.#logger.warn(`section "${section.id}" is already registered`);
      return;
    }
    this.#sections.push(section);
  }

  /**
   * @returns The registered sections, in registration order.
   */
  public sections(): readonly SettingsSection[] {
    return [...this.#sections];
  }
}
