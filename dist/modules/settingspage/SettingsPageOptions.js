import { Option } from "../../core/boot/options/Option.js";
import { OptionSchema } from "../../core/boot/options/OptionSchema.js";
const DEFAULT_SHORTCUT = "Mod+Alt+,";
const SETTINGS_PAGE_OPTIONS = OptionSchema.of({
  shortcut: Option.text(DEFAULT_SHORTCUT, { nonEmpty: true }),
  button: Option.boolean(true)
});
export {
  DEFAULT_SHORTCUT,
  SETTINGS_PAGE_OPTIONS
};
