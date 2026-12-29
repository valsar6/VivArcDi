import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { GRADIENT_ATTRIBUTE, LOOK_ATTRIBUTE } from '../../../src/shared/look/LookMarks.js';
import type { Rgba } from './vivaldiSkin.js';
import { contrast, hex, MIN_CONTRAST, opaque, overBackground, parseComputed } from './vivaldiSkin.js';

export const LIVE_FOLDER_THEMES: ReadonlyArray<readonly [string, string]> = [
  ['vivarcdi-light', 'arclight'],
  ['vivarcdi-pink', 'arcpink'],
  ['vivarcdi-green', 'arcgreen'],
  ['vivarcdi-dark', 'arcdark'],
  ['vivarcdi-pure-dark', 'arcdarkpure'],
];

const MARK = 'data-vivarcdi-live-check';
const SUBTITLE = '.vivarcdi-folders-subtitle';
const FOLDER = 'Pull Requests';
const TITLE = 'Fix the tab bar';
const SUBTEXT = 'ada · acme/web';
const HEAD = 'linear-gradient(';
const STOP = /(?:rgba?|color)\([^()]*\)/g;

/** The colors the scenario reads from the window and from the rows it draws. */
export interface SubtitleReading {
  look: boolean;
  gradient: boolean;
  image: string;
  color: string;
  opacity: string;
  activeRow: string;
}

const BUILD = `(() => {
  const span = (className, text) => {
    const element = document.createElement('span');
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const folder = document.createElement('div');
  folder.setAttribute('role', 'treeitem');
  folder.setAttribute('data-vivarcdi-folder-id', 'live-check');
  folder.setAttribute('data-vivarcdi-open', '');
  folder.setAttribute('data-vivarcdi-live-folder', '');
  folder.style.setProperty('--vivarcdi-depth', '0');
  const label = span('');
  label.setAttribute('data-vivarcdi-live-label', '');
  label.textContent = 'LIVE';
  folder.append(span('vivarcdi-folders-live-icon'), span('vivarcdi-folders-title', ${JSON.stringify(FOLDER)}), label);
  const row = (id, active) => {
    const element = document.createElement('div');
    element.setAttribute('role', 'link');
    element.setAttribute('data-vivarcdi-link-id', id);
    element.setAttribute('data-vivarcdi-link-subtitle', '');
    element.style.setProperty('--vivarcdi-depth', '1');
    if (active) element.setAttribute('data-vivarcdi-link-active', '');
    const lines = span('vivarcdi-folders-lines');
    lines.append(span('vivarcdi-folders-title', ${JSON.stringify(TITLE)}), span('vivarcdi-folders-subtitle', ${JSON.stringify(SUBTEXT)}));
    element.append(span('vivarcdi-folders-icon vivarcdi-folders-letter', 'F'), lines);
    return element;
  };
  return { folder, rest: row('live-check-rest', false), active: row('live-check-active', true) };
})()`;

/**
 * Draws the rows a live folder shows in the tab bar, one resting and one active, reads the colors of
 * the subtitle and of the active pill, then takes the rows away again.
 *
 * @param driver The lab driver.
 * @returns What the window shows for the subtitle row.
 */
export function readSubtitleRow(driver: Driver): Promise<SubtitleReading> {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  const container = quoteForJavaScriptSource(driver.selector('tabsContainer'));
  return driver.evaluate<SubtitleReading>(`(() => {
    const { folder, rest, active } = ${BUILD};
    const host = document.createElement('div');
    host.setAttribute('data-vivarcdi-folders', '');
    host.setAttribute(${JSON.stringify(MARK)}, '');
    host.append(folder, rest, active);
    document.querySelector(${container}).append(host);
    try {
      const root = document.querySelector(${browser});
      const style = getComputedStyle(rest.querySelector(${JSON.stringify(SUBTITLE)}));
      return {
        look: root.hasAttribute(${JSON.stringify(LOOK_ATTRIBUTE)}),
        gradient: root.hasAttribute(${JSON.stringify(GRADIENT_ATTRIBUTE)}),
        image: getComputedStyle(root).backgroundImage,
        color: style.color,
        opacity: style.opacity,
        activeRow: getComputedStyle(active).backgroundColor,
      };
    } finally {
      host.remove();
    }
  })()`);
}

function gradientSection(image: string): string {
  const start = image.indexOf(HEAD);
  if (start === -1) {
    return '';
  }
  let depth = 0;
  for (let index = start + HEAD.length - 1; index < image.length; index += 1) {
    if (image[index] === '(') {
      depth += 1;
    } else if (image[index] === ')' && (depth -= 1) === 0) {
      return image.slice(start, index + 1);
    }
  }
  return '';
}

/**
 * @param image The `background-image` of the browser root as `getComputedStyle` writes it.
 * @returns The colors of the first `linear-gradient`, in order, and none when there is no gradient.
 */
export function gradientStops(image: string): Rgba[] {
  return (gradientSection(image).match(STOP) ?? []).flatMap((text) => {
    const parsed = parseComputed(text);
    return parsed === null ? [] : [parsed];
  });
}

function ratioOf(color: string, opacity: string, background: Rgba): number | null {
  const parsed = parseComputed(color);
  if (parsed === null) {
    return null;
  }
  const alpha = ((parsed[3] ?? 0) / 255) * Number(opacity) * 255;
  return contrast(overBackground([parsed[0], parsed[1], parsed[2], alpha], background), background);
}

function resting(space: Rgba, stops: Rgba[]): Rgba[] {
  return [space, ...stops.map((stop) => overBackground(stop, space))];
}

function active(pill: Rgba, rests: Rgba[]): Rgba[] {
  return pill[3] === 255 ? [opaque(pill)] : rests.map((background) => overBackground(pill, background));
}

/**
 * @param theme The theme the reading was taken on.
 * @param reading What the window shows for the subtitle row.
 * @param space The color of the space, opaque.
 * @returns What is wrong with the readability of the subtitle, empty when every background reaches the minimum contrast.
 */
export function subtitleProblems(theme: string, reading: SubtitleReading, space: Rgba): string[] {
  if (!reading.look) {
    return [`${theme}: the sidebar shows no look mark (${LOOK_ATTRIBUTE})`];
  }
  const stops = reading.gradient ? gradientStops(reading.image) : [];
  if (reading.gradient && stops.length === 0) {
    return [`${theme}: the gradient of the palette cannot be read: ${reading.image}`];
  }
  const pill = parseComputed(reading.activeRow);
  if (pill === null) {
    return [`${theme}: cannot read the fill of the active row, ${JSON.stringify(reading.activeRow)}`];
  }
  const rests = resting(space, stops);
  return [rests, active(pill, rests)].flatMap((backgrounds, index) => {
    const state = index === 0 ? 'rest' : 'active';
    return backgrounds.flatMap((background) => {
      const ratio = ratioOf(reading.color, reading.opacity, background);
      if (ratio === null) {
        return [`${theme}: cannot read the subtitle color ${JSON.stringify(reading.color)}`];
      }
      return ratio < MIN_CONTRAST
        ? [`${theme}: the subtitle of a Live Folder row (${state}) is ${reading.color} at opacity ${reading.opacity} on ${hex(background)} (${state}), ${ratio.toFixed(2)}:1, under ${MIN_CONTRAST}:1`]
        : [];
    });
  });
}
