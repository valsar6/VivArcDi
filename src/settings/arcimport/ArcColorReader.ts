import { ColorField } from '../../modules/spacetheme/ColorField.js';
import { FULL, MAX_HANDLES } from '../../shared/look/SpaceColor.js';
import type { SpaceColor } from '../../shared/look/SpaceColor.js';

type Json = Readonly<Record<string, unknown>>;

const BYTE = 255;
const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const CHANNELS = 3;

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});
const inside = (value: unknown, ...path: readonly string[]): Json => path.reduce<Json>((found, key) => objectOf(found[key]), objectOf(value));
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const share = (value: number): number => Math.min(1, Math.max(0, value));
const percent = (value: unknown, missing: number): number => (isNumber(value) ? Math.round(share(value) * FULL) : missing);

const hexOf = (color: unknown): readonly string[] => {
  const { red, green, blue } = objectOf(color);
  const channels = [red, green, blue].filter(isNumber);
  const digits = channels.map((channel) => Math.round(share(channel) * BYTE).toString(HEX_RADIX).padStart(HEX_DIGITS, '0'));
  return digits.length === CHANNELS ? [`#${digits.join('')}`] : [];
};

/** Reads the theme that Arc keeps with a space. Part of the format known by `ArcSidebarReader`. */
export class ArcColorReader {
  /**
   * @param customInfo The `customInfo` of a space.
   * @returns Its color with intensity and grain, following the light or dark theme, or null when the
   * space has none that can be read.
   */
  public static read(customInfo: unknown): SpaceColor | null {
    const background = inside(customInfo, 'windowTheme', 'background');
    const looks = [inside(background, 'single', '_0'), inside(background, 'appearanceBased', 'light'), inside(background, 'appearanceBased', 'dark')];
    return looks.map((look) => ArcColorReader.#ofLook(look)).find((color) => color !== null) ?? null;
  }

  static #ofLook(look: Json): SpaceColor | null {
    const color = inside(look, 'style', 'color', '_0');
    const single = inside(color, 'blendedSingleColor', '_0');
    const gradient = inside(color, 'blendedGradient', '_0');
    const stops = Array.isArray(gradient['baseColors']) ? (gradient['baseColors'] as unknown[]) : [single['color']];
    const handles = stops.flatMap(hexOf).slice(0, MAX_HANDLES).map((hex) => ColorField.handleOf(hex));
    const { intensityFactor, noiseFactor } = { ...inside(single, 'modifiers'), ...inside(gradient, 'modifiers') } as Json;
    return handles.length === 0 ? null : { v: 1, scheme: 'auto', handles, intensity: percent(intensityFactor, FULL), grain: percent(noiseFactor, 0) };
  }
}
