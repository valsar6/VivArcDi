import { Module } from '../../core/boot/Module.js';
import type { ModuleContext, PrivateWindowPolicy } from '../../core/boot/Module.js';
import { WindowKeys } from '../../core/dom/WindowKeys.js';
import { SettingsOpener } from './SettingsOpener.js';
import { DEFAULT_SHORTCUT, SETTINGS_PAGE_OPTIONS } from './SettingsPageOptions.js';
import type { SettingsPageOptions } from './SettingsPageOptions.js';
import { ShortcutPattern } from './ShortcutPattern.js';

export class SettingsPage extends Module<SettingsPageOptions> {
  public static override id = 'settings-page';
  public static override privateWindows: PrivateWindowPolicy = 'allowed';

  public static override options = SETTINGS_PAGE_OPTIONS;

  #keys: WindowKeys<'open'> | null = null;

  /**
   * Opens the VivArcDi Settings page in a tab on the `shortcut` option. A shortcut that is not a
   * combination falls back to the default, with a warning. The module stores nothing.
   *
   * @param context What the module may use.
   */
  public override start(context: ModuleContext<SettingsPageOptions>): void {
    const { document, tabs, notices, logger, options } = context;
    const opener = new SettingsOpener({ tabs, notices, logger, origin: document.location.origin });
    const pattern = this.#pattern(options.shortcut, context);
    this.#keys = new WindowKeys<'open'>(document, (event) => (pattern.matches(event) ? 'open' : null), () => void opener.open());
    this.#keys.attach();
  }

  /**
   * Stops listening for the shortcut.
   */
  public override stop(): void {
    this.#keys?.detach();
    this.#keys = null;
  }

  #pattern(text: string, { logger }: ModuleContext<SettingsPageOptions>): ShortcutPattern {
    const parsed = ShortcutPattern.parse(text);
    if (parsed !== null) {
      return parsed;
    }
    logger.warn(`option "shortcut" is "${text}", not a combination such as ${DEFAULT_SHORTCUT}: using ${DEFAULT_SHORTCUT}`);
    return ShortcutPattern.parse(DEFAULT_SHORTCUT) as ShortcutPattern;
  }
}
