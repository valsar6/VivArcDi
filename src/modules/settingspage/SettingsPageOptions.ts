import { Option } from '../../core/boot/options/Option.js';
import { OptionSchema } from '../../core/boot/options/OptionSchema.js';
import type { OptionValues } from '../../core/boot/options/OptionSchema.js';

export const DEFAULT_SHORTCUT = 'Mod+Alt+,';

export const SETTINGS_PAGE_OPTIONS = OptionSchema.of({
  shortcut: Option.text(DEFAULT_SHORTCUT, { nonEmpty: true }),
  button: Option.boolean(true),
});

export type SettingsPageOptions = OptionValues<typeof SETTINGS_PAGE_OPTIONS>;
