import type { BrowserPrefs } from '../../core/browser/BrowserPrefs.js';
import type { Logger } from '../../core/support/Logger.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { SettingsCommand } from './SettingsCommand.js';

export const CURRENT_THEME_KEY = 'vivaldi.themes.current';
export const THEME_SCHEDULE_KEY = 'vivaldi.theme.schedule.enabled';
export const THEME_SCHEDULE_OFF = 'off';
export const THEME_COMMAND = 'python3 installer theme apply --theme';

/** Turns the theme schedule off and selects a theme through Vivaldi's preferences, or names the installer command that does. */
export class ApplyThemeCommand implements SettingsCommand {
  public readonly id = 'apply-theme';

  readonly #prefs: Pick<BrowserPrefs, 'canSet' | 'set'>;
  readonly #priv: boolean;
  readonly #theme: string;
  readonly #logger: Logger;

  /**
   * @param prefs Vivaldi's preferences.
   * @param priv True in a private window.
   * @param theme The theme id.
   * @param logger Receives the warning when the write throws.
   */
  constructor(prefs: Pick<BrowserPrefs, 'canSet' | 'set'>, priv: boolean, theme: string, logger: Logger) {
    this.#prefs = prefs;
    this.#priv = priv;
    this.#theme = theme;
    this.#logger = logger.child('ApplyThemeCommand');
  }

  public unavailableReason(): string | null {
    return this.#priv || !this.#prefs.canSet ? this.#installerText() : null;
  }

  public async execute(): Promise<CommandOutcome> {
    try {
      this.#prefs.set(THEME_SCHEDULE_KEY, THEME_SCHEDULE_OFF);
      this.#prefs.set(CURRENT_THEME_KEY, this.#theme);
      return await Promise.resolve<CommandOutcome>({ kind: 'done' });
    } catch (error) {
      this.#logger.warn('Cannot select the theme', error);
      return { kind: 'failed', message: this.#installerText() };
    }
  }

  public async undo(): Promise<void> {
    await Promise.resolve();
  }

  #installerText(): string {
    return `To select this theme, run: ${THEME_COMMAND} ${this.#theme}`;
  }
}
