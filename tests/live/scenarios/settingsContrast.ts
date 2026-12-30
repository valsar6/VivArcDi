import type { Driver } from '../../../scripts/live/Driver.js';
import { SETTINGS_PATH } from './settingsPage.js';
import { contrast, hex, MIN_CONTRAST, overBackground, parseComputed } from './vivaldiSkin.js';
import type { Rgba } from './vivaldiSkin.js';

const MIN_MARK_CONTRAST = 3;
const COLOR = /rgba?\([^)]*\)|color\(srgb [^)]*\)/g;

type Kind = 'text' | 'icon' | 'ring' | 'switch' | 'knob' | 'wave';

interface Painted {
  kind: Kind;
  what: string;
  color: string;
  /** The backgrounds behind it, nearest first, down to the ground of the page. */
  behind: string[];
}

/** What one reading of the page measured. */
export interface ContrastReading {
  counts: Record<string, number>;
  problems: string[];
}

const COLLECT = `(() => {
  const found = [];
  const drawn = '[data-vivarcdi-window]';
  const shown = (element) => element.checkVisibility({ visibilityProperty: true }) && element.getBoundingClientRect().width > 1;
  const inactive = (element) => element.closest(':disabled') !== null;
  const behind = (from) => {
    const layers = [];
    for (let element = from; element !== null; element = element.parentElement) {
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      layers.push(element === document.documentElement && backgroundImage !== 'none' ? backgroundImage : backgroundColor);
    }
    return layers;
  };
  const name = (element) => (element.closest('[id]')?.id ?? '') + ' ' + element.tagName.toLowerCase() + ' "' + (element.textContent ?? '').trim().slice(0, 40) + '"';
  const add = (kind, element, color, from = element) => found.push({ kind, what: name(element), color, behind: behind(from) });
  const usable = (element) => shown(element) && !inactive(element) && element.closest(drawn) === null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    if (walker.currentNode.data.trim() === '' || seen.has(element) || !usable(element)) continue;
    seen.add(element);
    add('text', element, getComputedStyle(element).color);
  }
  const search = document.querySelector('#settings-search input') ?? document.querySelector('input#settings-search');
  add('text', search, getComputedStyle(search, '::placeholder').color);
  for (const icon of document.querySelectorAll('svg')) {
    if (usable(icon) && getComputedStyle(icon).stroke !== 'none') add('icon', icon, getComputedStyle(icon).stroke);
  }
  for (const preview of document.querySelectorAll('[data-vivarcdi-card][aria-pressed="true"] [data-vivarcdi-card-preview]')) {
    if (shown(preview)) add('ring', preview, getComputedStyle(preview).outlineColor, preview.parentElement);
  }
  for (const toggle of document.querySelectorAll('[role="switch"]')) {
    if (!usable(toggle)) continue;
    const color = getComputedStyle(toggle).backgroundColor;
    add('switch', toggle, color, toggle.parentElement);
    add('knob', toggle, getComputedStyle(toggle.querySelector('[data-vivarcdi-knob]')).backgroundColor);
  }
  const tabs = document.getElementById('settings-nav');
  add('wave', tabs, getComputedStyle(tabs, '::after').backgroundColor);
  return found;
})()`;

function layered(front: Rgba, layers: readonly string[]): Rgba[] {
  const [layer, ...rest] = layers;
  if (layer === undefined) {
    return [front];
  }
  if (rest.length === 0 && layer.includes('gradient')) {
    return stopsOf(layer).map((stop) => overBackground(front, stop));
  }
  const color = parseComputed(layer);
  if (color === null) {
    return [];
  }
  return layered(overLayer(front, color), rest);
}

function stopsOf(gradient: string): Rgba[] {
  return (gradient.match(COLOR) ?? []).map((stop) => parseComputed(stop)).filter((stop): stop is Rgba => stop !== null);
}

function overLayer(front: Rgba, back: Rgba): Rgba {
  const [top, under] = [(front[3] ?? 0) / 255, (back[3] ?? 0) / 255];
  const alpha = top + under * (1 - top);
  if (alpha === 0) {
    return [0, 0, 0, 0];
  }
  const mix = (at: number): number => ((front[at] ?? 0) * top + (back[at] ?? 0) * under * (1 - top)) / alpha;
  return [mix(0), mix(1), mix(2), alpha * 255];
}

/**
 * @param painted Something the page paints.
 * @returns What is wrong with its contrast, on the worst stop of the ground when the ground is a gradient, or null.
 */
export function contrastProblem({ kind, what, color, behind }: Painted): string | null {
  const front = parseComputed(color);
  const grounds = layered([0, 0, 0, 0], behind);
  if (front === null || grounds.length === 0) {
    return `${kind} of ${what}: cannot read ${color} on ${behind.join(', ')}`;
  }
  const least = kind === 'text' ? MIN_CONTRAST : MIN_MARK_CONTRAST;
  const measured = grounds.map((ground) => ({ ground, ratio: contrast(overBackground(front, ground), ground) })).sort((a, b) => a.ratio - b.ratio);
  const worst = measured[0] as { ground: Rgba; ratio: number };
  return worst.ratio >= least ? null : `${kind} of ${what}: ${hex(front)} on ${hex(worst.ground)} is ${worst.ratio.toFixed(2)}:1, under ${least}:1`;
}

/**
 * Measures the contrast of the text, the icons, the rings, the switches and the wave that the settings page shows.
 * What is off, and the windows drawn in the cards, are left out.
 *
 * @param driver The lab driver.
 * @returns How many of each kind it measured, and the ones that are not readable.
 */
export async function measureContrast(driver: Driver): Promise<ContrastReading> {
  const painted = await driver.evaluateInTab<Painted[]>(SETTINGS_PATH, COLLECT);
  const counts: Record<string, number> = {};
  for (const { kind } of painted) {
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return { counts, problems: painted.map(contrastProblem).filter((problem): problem is string => problem !== null) };
}
