import { Option } from "../../core/boot/options/Option.js";
import { OptionSchema } from "../../core/boot/options/OptionSchema.js";
const NO_WAVE = "none";
const CHOICES = [NO_WAVE, "still-water", "ripple", "swell", "breaking-wave"];
const TOOLBAR_WAVES_OPTIONS = OptionSchema.of({
  wave: Option.choice(NO_WAVE, CHOICES)
});
export {
  NO_WAVE,
  TOOLBAR_WAVES_OPTIONS
};
