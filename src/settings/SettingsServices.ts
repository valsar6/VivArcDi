import type { BrowserPrefs } from '../core/browser/BrowserPrefs.js';
import type { StoredReader } from '../core/browser/StoredFormat.js';
import type { Logger } from '../core/support/Logger.js';
import type { SkinChoice } from '../modules/sidebarlook/SkinChoice.js';
import type { SettingsChoices } from './SettingsChoices.js';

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
  readonly choices: SettingsChoices;
  readonly prefs: BrowserPrefs;
  readonly diagnostic: DiagnosticSource;
  /** What VivArcDi saved on this computer, read only. */
  readonly storage: StoredReader;
  readonly skin: SkinChoice;
  readonly priv: boolean;
  readonly logger: Logger;
}
