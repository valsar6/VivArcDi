import type { VersionedStorage } from '../browser/StoredFormat.js';
import type { ModuleOptions } from './types.js';

/** Changes the `modules` section of `config.json` before the modules are checked and started. */
export interface ModuleOverrides {
  /**
   * @param storage The window's storage.
   * @param privateWindow True in a private window.
   * @param modules The `modules` section of `config.json`.
   * @returns The section to use; the given one when nothing overrides it.
   */
  apply(storage: VersionedStorage, privateWindow: boolean, modules: Readonly<Record<string, ModuleOptions>>): Promise<Record<string, ModuleOptions>>;
}

export const NO_OVERRIDES: ModuleOverrides = {
  apply: (_storage, _privateWindow, modules) => Promise.resolve({ ...modules }),
};
