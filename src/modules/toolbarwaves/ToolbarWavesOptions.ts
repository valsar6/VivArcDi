import { Option } from '../../core/boot/options/Option.js';
import { OptionSchema } from '../../core/boot/options/OptionSchema.js';
import type { OptionValues } from '../../core/boot/options/OptionSchema.js';
import type { WaveId } from './WaveStrategy.js';

export const NO_WAVE = 'none';

const CHOICES: ReadonlyArray<WaveId | typeof NO_WAVE> = [NO_WAVE, 'still-water', 'ripple', 'swell', 'breaking-wave'];

export const TOOLBAR_WAVES_OPTIONS = OptionSchema.of({
  wave: Option.choice<WaveId | typeof NO_WAVE>(NO_WAVE, CHOICES),
});

export type ToolbarWavesOptions = OptionValues<typeof TOOLBAR_WAVES_OPTIONS>;
