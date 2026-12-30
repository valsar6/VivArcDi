import type { Logger } from '../core/support/Logger.js';
import type { SettingsSection } from './SettingsSection.js';
import type { TabId } from './SettingsTabs.js';

/** A section that is known only when the window answers; the page keeps its place in the tab. */
export interface ExpectedSection {
  readonly tab: TabId;
  /** The section, or null when there is none to show. */
  readonly arrives: Promise<SettingsSection | null>;
}

export class SettingsRegistry {
  #entries: Array<SettingsSection | ExpectedSection> = [];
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
    if (this.#entries.some((known) => 'id' in known && known.id === section.id)) {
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
  public expect(section: ExpectedSection): void {
    this.#entries.push(section);
  }

  /**
   * @returns The registered and the expected sections, in registration order.
   */
  public entries(): ReadonlyArray<SettingsSection | ExpectedSection> {
    return [...this.#entries];
  }
}
