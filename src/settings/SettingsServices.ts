import type { BrowserPrefs } from '../core/browser/BrowserPrefs.js';
import type { SaveOutcome } from '../core/browser/SavingStorage.js';
import type { Logger } from '../core/support/Logger.js';

/**
 * The stored choices of the page, as the sections see them.
 */
export interface ChoiceStore {
  read(): Promise<unknown>;
  set(patch: object): Promise<SaveOutcome>;
}

/**
 * Where a section reads the boot diagnostic.
 */
export interface DiagnosticSource {
  read(): Promise<string | undefined>;
}

/**
 * Everything the sections of the settings page may use, injected by the page's composition root.
 */
export interface SettingsServices {
  readonly choices: ChoiceStore;
  readonly prefs: BrowserPrefs;
  readonly diagnostic: DiagnosticSource;
  readonly priv: boolean;
  readonly logger: Logger;
}
