import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { TILE_WAIT_MS } from './unreadDot.js';

const SYSTEM_THEMES = 'vivaldi.themes.system';
const CURRENT_THEME = 'vivaldi.themes.current';
const SCHEDULE = 'vivaldi.theme.schedule.enabled';
const SCHEDULE_OFF = 'off';
const LIGHT_FROM = 0.5;
const HEX = /^#([0-9a-f]{6})$/i;

export type Rgba = [number, number, number, number];

export interface Theme {
  id: string;
  name?: string;
  colorBg?: string;
  backgroundImage?: string;
}

export interface Reading {
  dot: Rgba;
  accent: Rgba;
  backdrop: Rgba;
}

/**
 * @param colour A colour as red, green, blue and alpha.
 * @returns Its relative luminance, as WCAG defines it.
 */
export function luminance([red, green, blue]: Rgba): number {
  const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @param first A colour.
 * @param second Another colour.
 * @returns Their contrast ratio, at least 1.
 */
export function contrast(first: Rgba, second: Rgba): number {
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * @param colour A colour.
 * @returns It as `rgba(r, g, b, a)` for an error message.
 */
export function describeColour([red, green, blue, alpha]: Rgba): string {
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/**
 * @param themes The themes of Vivaldi.
 * @returns Of the themes with a `#rrggbb` `colorBg` and no background image, which would hide the colour behind the dot,
 * the lightest and the darkest; null when they are not one light and one dark.
 */
export function lightestAndDarkest(themes: Theme[]): { lightest: Theme; darkest: Theme } | null {
  const measured = themes
    .filter((theme) => !theme.backgroundImage)
    .map((theme) => ({ theme, value: luminanceOf(theme.colorBg) }))
    .filter((entry): entry is { theme: Theme; value: number } => entry.value !== null)
    .sort((a, b) => a.value - b.value);
  const darkest = measured[0];
  const lightest = measured.at(-1);
  return darkest === undefined || lightest === undefined || darkest.value >= LIGHT_FROM || lightest.value < LIGHT_FROM ? null : { lightest: lightest.theme, darkest: darkest.theme };
}

function luminanceOf(colour: string | undefined): number | null {
  const digits = HEX.exec(colour ?? '')?.[1];
  if (digits === undefined) {
    return null;
  }
  const [red, green, blue] = [0, 2, 4].map((at) => parseInt(digits.slice(at, at + 2), 16));
  return luminance([red ?? 0, green ?? 0, blue ?? 0, 255]);
}

/**
 * @param driver The lab driver.
 * @returns Vivaldi's own themes, the id of the current one and the state of the theme schedule.
 */
export async function readThemes(driver: Driver): Promise<{ system: Theme[]; current: string; schedule: string }> {
  const read = (path: string): string => `new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(path)}, (result) => resolve(result?.value)))`;
  const system = await driver.evaluate<Theme[] | undefined>(read(SYSTEM_THEMES));
  const current = await driver.evaluate<string>(read(CURRENT_THEME));
  const schedule = await driver.evaluate<string>(read(SCHEDULE));
  return { system: Array.isArray(system) ? system : [], current, schedule };
}

/**
 * Sets the theme and the theme schedule without waiting for the interface to follow.
 *
 * @param driver The lab driver.
 * @param id The id of the theme.
 * @param schedule The state of the schedule; while it is not `off`, Vivaldi ignores the theme.
 */
export async function setTheme(driver: Driver, id: string, schedule: string): Promise<void> {
  const write = (path: string, value: string): Promise<void> => driver.evaluate(`vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(path)}, value: ${quoteForJavaScriptSource(value)} })`);
  await write(SCHEDULE, schedule);
  await write(CURRENT_THEME, id);
}

/**
 * Turns the theme schedule off, selects a theme and waits until the interface shows its background colour.
 *
 * @param driver The lab driver.
 * @param theme The theme to select.
 * @throws {Error} When `--colorBg` on the browser does not change in time.
 */
export async function selectTheme(driver: Driver, theme: Theme): Promise<void> {
  const colour = `getComputedStyle(document.querySelector(${quoteForJavaScriptSource(driver.selector('browser'))})).getPropertyValue('--colorBg').trim()`;
  const before = await driver.evaluate<string>(colour);
  await setTheme(driver, theme.id, SCHEDULE_OFF);
  if (before.toLowerCase() === (theme.colorBg ?? '').toLowerCase()) {
    return;
  }
  await driver.waitFor(`${colour} !== ${quoteForJavaScriptSource(before)}`, TILE_WAIT_MS).catch(() => Promise.reject(new Error(`--colorBg stayed ${before} after the theme "${theme.name ?? theme.id}" was selected`)));
}

/**
 * Reads, on a tile that shows the dot, the colour of the dot, the colour `--colorHighlightBg` resolves to on the
 * tile, and the colour behind the dot: the backgrounds of the tile and of its ancestors laid over each other
 * until one is opaque, then white. Background images and `backdrop-filter` are ignored.
 *
 * @param driver The lab driver.
 * @param tile The selector of the tile.
 * @returns The three colours as red, green, blue and alpha, with alpha from 0 to 255.
 */
export function readDotColours(driver: Driver, tile: string): Promise<Reading> {
  return driver.evaluate<Reading>(`(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const tile = document.querySelector(${quoteForJavaScriptSource(tile)});
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (value) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = '#010203';
      canvas.fillStyle = value;
      if (canvas.fillStyle === '#010203' && value.replace(/\\s/g, '') !== '#010203') throw new Error('the colour "' + value + '" is not one the page can read');
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    };
    const accent = getComputedStyle(tile).getPropertyValue('--colorHighlightBg').trim();
    if (accent === '') throw new Error('the tile resolves no --colorHighlightBg');
    const over = (front, back) => {
      const alpha = front[3] / 255 + (back[3] / 255) * (1 - front[3] / 255);
      if (alpha === 0) return [0, 0, 0, 0];
      const mix = (at) => Math.round((front[at] * (front[3] / 255) + back[at] * (back[3] / 255) * (1 - front[3] / 255)) / alpha);
      return [mix(0), mix(1), mix(2), Math.round(alpha * 255)];
    };
    let backdrop = [0, 0, 0, 0];
    for (let element = tile; element !== null && backdrop[3] < 255; element = element.parentElement) {
      backdrop = over(backdrop, rgba(getComputedStyle(element).backgroundColor));
    }
    return { dot: rgba(getComputedStyle(tile, '::after').backgroundColor), accent: rgba(accent), backdrop: over(backdrop, [255, 255, 255, 255]) };
  })()`);
}
