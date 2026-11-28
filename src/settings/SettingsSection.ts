import type { SettingsServices } from './SettingsServices.js';

/**
 * One block of the settings page, with an entry in the navigation and a place in the content.
 */
export interface SettingsSection {
  readonly id: string;
  readonly title: string;
  readonly description: string;

  /**
   * Draws the body of the section.
   *
   * @param host Empty element below the section's title and description.
   * @param services What the section may use.
   */
  render(host: HTMLElement, services: SettingsServices): void;
}
