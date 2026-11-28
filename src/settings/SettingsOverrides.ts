import type { ModuleOverrides } from '../core/boot/ModuleOverrides.js';
import type { ModuleOptions } from '../core/boot/types.js';
import type { VersionedStorage } from '../core/browser/StoredFormat.js';
import { SettingsChoices } from './SettingsChoices.js';

export class SettingsOverrides implements ModuleOverrides {
  /**
   * Lays the module switches the user made in the settings page over `config.json`.
   *
   * @param storage The window's storage; a choice that breaks its schema reads as none.
   * @param privateWindow True in a private window, where the page's choices do not apply.
   * @param modules The `modules` section of `config.json`.
   * @returns A copy where each module named in `config.json` takes its saved switch as `enabled`;
   * every other option and every module without a switch stays as written.
   */
  public async apply(
    storage: VersionedStorage,
    privateWindow: boolean,
    modules: Readonly<Record<string, ModuleOptions>>,
  ): Promise<Record<string, ModuleOptions>> {
    const result: Record<string, ModuleOptions> = { ...modules };
    if (privateWindow) {
      return result;
    }
    const { modules: switches } = await new SettingsChoices(storage, false).read();
    for (const [id, enabled] of Object.entries(switches)) {
      const options = result[id];
      if (options !== undefined) {
        result[id] = { ...options, enabled };
      }
    }
    return result;
  }
}
