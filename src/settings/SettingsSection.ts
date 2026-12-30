import type { SettingsServices } from './SettingsServices.js';
import type { TabId } from './SettingsTabs.js';

/**
 * One block of the settings page, in one of its tabs.
 */
export interface SettingsSection {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  /** The tab that holds the section; without it the section follows the features. */
  readonly tab?: TabId;

  /**
   * Draws the body of the section.
   *
   * @param host Empty element below the section's title and description.
   * @param services What the section may use.
   */
  render(host: HTMLElement, services: SettingsServices): void;
}
