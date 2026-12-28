import { readFileSync } from 'node:fs';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const SKIN_KEY = 'vivarcdi.skin';
export const VIVALDI_SKIN = 'vivaldi';
export const PALETTE_SKIN = 'palette';
export const LIGHT_THEME = 'vivarcdi-light';
export const DARK_THEME = 'vivarcdi-dark';
export const WAIT_MS = 15_000;
export const MIN_CONTRAST = 4.5;
/** The share of the ink in the secondary text, the token `$sidebar-muted-ink`. */
export const MUTED_SHARE = 0.75;

const CATALOG = new URL('../../../installer/vivarcdi/theme.json', import.meta.url);
const USER_THEMES = 'vivaldi.themes.user';
const CURRENT_THEME = 'vivaldi.themes.current';
const SCHEDULE = 'vivaldi.theme.schedule.enabled';
const CATALOG_KEYS = [USER_THEMES, SCHEDULE];
const PALETTE_ATTRIBUTE = 'data-vivarcdi-palette';

export type Rgba = [number, number, number, number];

export interface SkinReading {
  palette: string | null;
  gradient: boolean;
  resolved: { space: string; pill: string; ink: string };
  theme: { bg: string; bgIntense: string; fg: string };
  raw: string;
  painted: { tabBar: string; row: string; title: string };
}

/**
 * @param driver The lab driver.
 * @param key A preference path.
 * @returns Its value.
 */
export function readPref(driver: Driver, key: string): Promise<unknown> {
  return driver.evaluate(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(key)}, (result) => resolve(result?.value)))`);
}

/**
 * @param driver The lab driver.
 * @param key A preference path.
 * @param value The value to write.
 * @returns Settles when the write is accepted.
 */
export function writePref(driver: Driver, key: string, value: unknown): Promise<unknown> {
  return driver.evaluate(`vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(key)}, value: ${JSON.stringify(value)} })`);
}

/**
 * @param skin A skin name.
 * @returns The text the storage keeps for it, as version 1 of `vivarcdi.skin` encodes it.
 */
export function storedSkinText(skin: string): string {
  return JSON.stringify(skin);
}

/**
 * @param driver The lab driver.
 * @param text The text to store under `vivarcdi.skin`, or null to remove the key.
 */
export async function storeSkin(driver: Driver, text: string | null): Promise<void> {
  const key = JSON.stringify(SKIN_KEY);
  await driver.evaluate(text === null ? `chrome.storage.local.remove(${key})` : `chrome.storage.local.set({ [${key}]: ${JSON.stringify(text)} })`);
}

/**
 * @param driver The lab driver.
 * @param palette A palette name.
 * @returns An expression true when the window shows that palette.
 */
export function paletteIs(driver: Driver, palette: string): string {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  return `document.querySelector(${browser})?.getAttribute(${JSON.stringify(PALETTE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(palette)}`;
}

/**
 * @param driver The lab driver.
 * @param palette A palette name.
 */
export async function waitForPalette(driver: Driver, palette: string): Promise<void> {
  await driver.waitFor(paletteIs(driver, palette), WAIT_MS);
}

/**
 * Runs a check with the stored skin set to the given text, then puts the stored text back and waits
 * for the window to paint again.
 *
 * @param driver The lab driver.
 * @param text The text to store, or null to remove the key.
 * @param check What to run with the stored skin in place.
 * @returns What the check returns.
 */
export async function withStoredSkin<T>(driver: Driver, text: string | null, check: () => Promise<T>): Promise<T> {
  const before = (await driver.storage<string>(SKIN_KEY)) ?? null;
  await storeSkin(driver, text);
  try {
    return await check();
  } finally {
    await storeSkin(driver, before);
    const browser = quoteForJavaScriptSource(driver.selector('browser'));
    const expected = before === storedSkinText(VIVALDI_SKIN) ? paletteIs(driver, VIVALDI_SKIN) : `!(${paletteIs(driver, VIVALDI_SKIN)})`;
    await driver.waitFor(`document.querySelector(${browser}) !== null && (${expected})`, WAIT_MS).catch(() => undefined);
  }
}

/**
 * @param driver The lab driver.
 * @param theme A theme id.
 */
export async function setTheme(driver: Driver, theme: string): Promise<void> {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  await writePref(driver, CURRENT_THEME, theme);
  await driver.waitFor(`document.querySelector(${browser})?.classList.contains(${quoteForJavaScriptSource(`theme-id-${theme}`)})`, WAIT_MS);
}

/**
 * Runs a check with the VivArcDi themes installed and the theme schedule off, then puts the theme
 * preferences back.
 *
 * @param driver The lab driver.
 * @param check What to run.
 * @returns What the check returns.
 */
export async function withThemeCatalog<T>(driver: Driver, check: () => Promise<T>): Promise<T> {
  const before = await Promise.all(CATALOG_KEYS.map((key) => readPref(driver, key)));
  const { themes } = JSON.parse(readFileSync(CATALOG, 'utf8')) as { themes: unknown[] };
  try {
    await writePref(driver, USER_THEMES, themes);
    await writePref(driver, SCHEDULE, 'off');
    return await check();
  } finally {
    for (const [index, key] of CATALOG_KEYS.entries()) {
      await writePref(driver, key, before[index]);
    }
  }
}

/**
 * Runs a check on a theme, with the theme preferences put back afterwards.
 *
 * @param driver The lab driver.
 * @param theme A theme id.
 * @param check What to run.
 * @returns What the check returns.
 */
export async function withTheme<T>(driver: Driver, theme: string, check: () => Promise<T>): Promise<T> {
  return withThemeCatalog(driver, async () => {
    await setTheme(driver, theme);
    return check();
  });
}

const RESOLVE = `(function () {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  return (value) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = '#000000';
    canvas.fillStyle = value;
    canvas.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = canvas.getImageData(0, 0, 1, 1).data;
    return [red, green, blue, alpha].join(',');
  };
})()`;

/**
 * @param driver The lab driver.
 * @returns An expression that evaluates to the reading of the colors the window shows.
 */
export function skinExpression(driver: Driver): string {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  const tabBar = quoteForJavaScriptSource(driver.selector('tabBar'));
  const pinned = quoteForJavaScriptSource(driver.selector('pinnedTab'));
  return `(() => {
    const resolve = ${RESOLVE};
    const root = document.querySelector(${browser});
    const probe = document.createElement('span');
    root.append(probe);
    const read = (name) => {
      probe.style.color = 'var(' + name + ')';
      return resolve(getComputedStyle(probe).color);
    };
    const colors = {
      space: read('--vivarcdi-space'),
      pill: read('--vivarcdi-pill'),
      ink: read('--vivarcdi-ink'),
      bg: read('--colorBg'),
      bgIntense: read('--colorBgIntense'),
      fg: read('--colorFg'),
    };
    probe.remove();
    const rows = [...document.querySelectorAll('.tab-wrapper')]
      .filter((row) => row.closest('[data-vivarcdi-favorite]') === null && row.closest(${pinned}) === null && row.getBoundingClientRect().height > 0);
    const active = rows.find((row) => row.querySelector('.tab.active') !== null);
    const title = active?.querySelector('.tab.active .title') ?? null;
    return {
      palette: root.getAttribute(${JSON.stringify(PALETTE_ATTRIBUTE)}),
      gradient: root.hasAttribute('data-vivarcdi-gradient'),
      resolved: { space: colors.space, pill: colors.pill, ink: colors.ink },
      theme: { bg: colors.bg, bgIntense: colors.bgIntense, fg: colors.fg },
      raw: getComputedStyle(root).getPropertyValue('--colorBg').trim(),
      painted: {
        tabBar: resolve(getComputedStyle(document.querySelector(${tabBar})).backgroundColor),
        row: active === undefined ? 'none' : resolve(getComputedStyle(active).backgroundColor),
        title: title === null ? 'none' : resolve(getComputedStyle(title).color),
      },
    };
  })()`;
}

/**
 * Reads the colors the window shows for the sidebar and the colors of the active Vivaldi theme.
 *
 * @param driver The lab driver.
 * @returns The resolved colors of the sidebar and of the theme, and the painted colors of the tab bar and the active Today row.
 */
export function readSkin(driver: Driver): Promise<SkinReading> {
  return driver.evaluate<SkinReading>(skinExpression(driver));
}

function same(label: string, actual: string, expected: string): string[] {
  return actual === expected ? [] : [`${label} is ${actual}, ${expected}`];
}

/**
 * @param reading A reading of the sidebar.
 * @param theme The theme the reading was taken on.
 * @returns What is wrong with the colors of the sidebar, empty when the skin shows the theme's colors.
 */
export function skinProblems(reading: SkinReading, theme: string): string[] {
  const wrong = [
    ...same('the palette', String(reading.palette), VIVALDI_SKIN),
    ...(reading.gradient ? ['the sidebar shows a gradient'] : []),
    ...same('the space', reading.resolved.space, `the theme background ${reading.theme.bg}`),
    ...same('the pill', reading.resolved.pill, `the theme intense background ${reading.theme.bgIntense}`),
    ...same('the ink', reading.resolved.ink, `the theme text ${reading.theme.fg}`),
    ...same('the tab bar paint', reading.painted.tabBar, `the theme background ${reading.theme.bg}`),
    ...same('the active row paint', reading.painted.row, `the theme intense background ${reading.theme.bgIntense}`),
    ...same('the active title color', reading.painted.title, `the theme text ${reading.theme.fg}`),
  ];
  return wrong.map((problem) => `${theme}: ${problem}`);
}

/**
 * @param rgba A color as the canvas returns it.
 * @returns The color over an opaque background in the same form, without alpha.
 */
export function opaque(rgba: Rgba): Rgba {
  return [rgba[0], rgba[1], rgba[2], 255];
}

/**
 * @param rgba A color in sRGB.
 * @returns Its relative luminance.
 */
export function luminance([red, green, blue]: Rgba): number {
  const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @param first A color in sRGB.
 * @param second A color in sRGB.
 * @returns The WCAG contrast ratio of the two colors.
 */
export function contrast(first: Rgba, second: Rgba): number {
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * @param rgba A color in sRGB.
 * @returns The color as `#rrggbb`, for reading in a failure message.
 */
export function hex(rgba: Rgba): string {
  return `#${rgba
    .slice(0, 3)
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * @param value A resolved color as the canvas returns it, `red,green,blue,alpha`.
 * @returns Its channels, 0 when the value cannot be read.
 */
export function channelsOf(value: string): Rgba {
  const parts = value.split(',').map((part) => Number(part));
  const [red = 0, green = 0, blue = 0, alpha = 0] = parts;
  return [red, green, blue, alpha];
}

const SRGB = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/;
const RGB = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/;

function channels(match: RegExpExecArray, scale: number): Rgba {
  const [, red = '0', green = '0', blue = '0', alpha = '1'] = match;
  return [Number(red) * scale, Number(green) * scale, Number(blue) * scale, Number(alpha) * 255];
}

/**
 * @param value A color as `getComputedStyle` serializes it, in `rgb()`, `rgba()` or `color(srgb ...)` form.
 * @returns Its channels, 0 to 255, or null when the text has another form.
 */
export function parseComputed(value: string): Rgba | null {
  const text = value.trim();
  const srgb = SRGB.exec(text);
  if (srgb !== null) {
    return channels(srgb, 255);
  }
  const rgb = RGB.exec(text);
  return rgb === null ? null : channels(rgb, 1);
}

/**
 * Mixes a text color over an opaque background.
 *
 * @param text The text color, with its alpha.
 * @param background The opaque color behind it.
 * @returns The color on screen.
 */
export function overBackground([red = 0, green = 0, blue = 0, alpha = 255]: Rgba, [backRed = 0, backGreen = 0, backBlue = 0]: Rgba): Rgba {
  const share = alpha / 255;
  return [red * share + backRed * (1 - share), green * share + backGreen * (1 - share), blue * share + backBlue * (1 - share), 255];
}

/**
 * @param driver The lab driver.
 */
export async function nextFrames(driver: Driver): Promise<void> {
  await driver.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))`);
}
