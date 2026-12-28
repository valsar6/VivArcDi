import { Option } from '../../core/boot/options/Option.js';
import { OptionSchema } from '../../core/boot/options/OptionSchema.js';
import type { OptionValues } from '../../core/boot/options/OptionSchema.js';

const DEFAULT_TOAST_MS = 2000;
const MIN_TOAST_MS = 500;
const MAX_TOAST_MS = 10000;

export const ADDRESS_ACTIONS_OPTIONS = OptionSchema.of({
  copyLink: Option.boolean(true),
  siteControls: Option.boolean(true),
  extensionShortcut: Option.boolean(true),
  translate: Option.boolean(true),
  toastMs: Option.number(DEFAULT_TOAST_MS, { min: MIN_TOAST_MS, max: MAX_TOAST_MS }),
  addressEdit: Option.boolean(false),
});

export type AddressActionsOptions = OptionValues<typeof ADDRESS_ACTIONS_OPTIONS>;
