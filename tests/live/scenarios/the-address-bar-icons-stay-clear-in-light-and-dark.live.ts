import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { COPY_BUTTON, GROUP, SITE_BUTTON, TAB_BAR_FIELD, TRANSLATE_BUTTON, withAddressInTabBar } from './addressActions.js';
import { INFO, closePanel, openPanel } from './addressEdit.js';
import { TOLERANCE } from './column.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';
import {
  DARK_THEME,
  LIGHT_THEME,
  WAIT_MS,
  contrast,
  luminance,
  nextFrames,
  overBackground,
  setTheme,
  withThemeCatalog,
} from './vivaldiSkin.js';
import type { Rgba } from './vivaldiSkin.js';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Drawing {
  box: Box;
  viewBox: string | null;
  stroke: string | null;
  strokeWidth: string | null;
  fill: string | null;
  linecap: string | null;
  linejoin: string | null;
  hidden: string | null;
  paths: number;
  emptyPaths: number;
  color: string;
  fills: string[];
}

interface LitReading {
  color: Rgba;
  backdrop: Rgba;
}

interface IconReading {
  id: string;
  name: string;
  shown: boolean;
  hit: boolean;
  box: Box | null;
  drawing: Drawing | null;
  color: Rgba | null;
  backdrop: Rgba | null;
  lit: LitReading | null;
}

interface Reading {
  theme: string;
  background: Rgba;
  icons: IconReading[];
}

type Scene = 'rest' | 'open';

const FIELD_GROUP = `${TAB_BAR_FIELD} ${GROUP}`;
const GROUP_ACTIONS = `${FIELD_GROUP} [data-vivarcdi-address-action]`;
const ICON_WAIT_MS = 3000;
const DRAWING_SIZE = 16;
const BUTTON_SIZE = 22;
const STROKE_WIDTH = 1.5;
const FILLED_LIGHTHOUSE_PARTS = 2;
const SIZE_TOLERANCE = 0.5;
const LIT_COLOR_DISTANCE = 10;
const MIN_ICON_CONTRAST = 3;
const LIGHT_MIN_LUMINANCE = 0.5;
const DARK_MAX_LUMINANCE = 0.2;
const WAITED_ICONS: Record<Scene, ReadonlyArray<readonly [string, string]>> = {
  rest: [
    ['Translate', `${FIELD_GROUP} ${TRANSLATE_BUTTON}`],
    ['Copy link', `${FIELD_GROUP} ${COPY_BUTTON}`],
    ['Site controls', `${FIELD_GROUP} ${SITE_BUTTON}`],
  ],
  open: [
    ['Translate', `${FIELD_GROUP} ${TRANSLATE_BUTTON}`],
    ['Copy link', `${FIELD_GROUP} ${COPY_BUTTON}`],
    ['Site information', INFO],
  ],
};

function visibleSource(css: string): string {
  return `(() => {
    const element = document.querySelector(${JSON.stringify(css)});
    if (!element) return false;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
  })()`;
}

const READ_SOURCE = `(() => {
  const resolve = (() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    return (value) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = '#000000';
      canvas.fillStyle = value;
      canvas.fillRect(0, 0, 1, 1);
      return Array.from(canvas.getImageData(0, 0, 1, 1).data);
    };
  })();
  const browser = document.querySelector('#browser');
  const probe = document.createElement('span');
  browser.append(probe);
  probe.style.color = 'var(--colorBg)';
  const background = resolve(getComputedStyle(probe).color);
  probe.remove();
  const over = (front, back) => {
    const share = front[3] / 255;
    return [
      front[0] * share + back[0] * (1 - share),
      front[1] * share + back[1] * (1 - share),
      front[2] * share + back[2] * (1 - share),
      255,
    ];
  };
  const backdropOf = (element) => {
    const layers = [];
    for (let node = element; node !== null; node = node.parentElement) {
      const paint = resolve(getComputedStyle(node).backgroundColor);
      if (paint[3] > 0) layers.push(paint);
    }
    let backdrop = background;
    for (let index = layers.length - 1; index >= 0; index--) backdrop = over(layers[index], backdrop);
    return backdrop;
  };
  const boxOf = (rect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
  const LABELS = { translate: 'Translate', copyLink: 'Copy link', siteControls: 'Site controls', info: 'Site information' };
  const read = (id, element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const shown = style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity) > 0 && box.width > 0 && box.height > 0;
    const name = LABELS[id] ?? 'extension shortcut';
    if (!shown) {
      return { id, name, shown: false, hit: false, box: null, drawing: null, color: null, backdrop: null, lit: null };
    }
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const svg = element.querySelector('svg');
    const drawing = svg === null ? null : (() => {
      const svgBox = svg.getBoundingClientRect();
      const paths = Array.from(svg.querySelectorAll('path'));
      return {
        box: boxOf(svgBox),
        viewBox: svg.getAttribute('viewBox'),
        stroke: svg.getAttribute('stroke'),
        strokeWidth: svg.getAttribute('stroke-width'),
        fill: svg.getAttribute('fill'),
        linecap: svg.getAttribute('stroke-linecap'),
        linejoin: svg.getAttribute('stroke-linejoin'),
        hidden: svg.getAttribute('aria-hidden'),
        paths: paths.length,
        emptyPaths: paths.filter((path) => (path.getAttribute('d') ?? '').trim() === '').length,
        color: getComputedStyle(svg).stroke,
        fills: paths.map((path) => getComputedStyle(path).fill).filter((value) => value !== 'none'),
      };
    })();
    const color = resolve(style.color);
    const backdrop = backdropOf(element);
    let lit = null;
    if (id === 'translate') {
      const before = element.getAttribute('aria-pressed');
      element.setAttribute('aria-pressed', 'true');
      const litStyle = getComputedStyle(element);
      lit = { color: resolve(litStyle.color), backdrop: backdropOf(element) };
      if (before === null) element.removeAttribute('aria-pressed');
      else element.setAttribute('aria-pressed', before);
    }
    return {
      id,
      name,
      shown,
      hit: hit !== null && (element === hit || element.contains(hit)),
      box: boxOf(box),
      drawing,
      color,
      backdrop,
      lit,
    };
  };
  const actions = Array.from(document.querySelectorAll(${JSON.stringify(GROUP_ACTIONS)})).map((element) => [
    element.getAttribute('data-vivarcdi-address-action') ?? 'unknown',
    element,
  ]);
  const info = document.querySelector(${JSON.stringify(INFO)});
  const entries = info === null ? actions : [...actions, ['info', info]];
  return {
    theme: browser?.className ?? '',
    background,
    icons: entries.map(([id, element]) => read(id, element)),
  };
})()`;

function boxOf(icon: IconReading): Box {
  return icon.box ?? { left: 0, top: 0, right: 0, bottom: 0 };
}

function widthOf(box: Box): number {
  return box.right - box.left;
}

function heightOf(box: Box): number {
  return box.bottom - box.top;
}

function centerX(box: Box): number {
  return (box.left + box.right) / 2;
}

function centerY(box: Box): number {
  return (box.top + box.bottom) / 2;
}

function closeTo(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

function ratioOf(color: Rgba, backdrop: Rgba): number {
  return contrast(overBackground(color, backdrop), backdrop);
}

function themeProblems(reading: Reading, theme: string): string[] {
  const problems: string[] = [];
  if (!reading.theme.split(/\s+/).includes(`theme-id-${theme}`)) {
    problems.push(`the window did not take the theme ${theme}`);
  }
  const level = luminance(reading.background);
  if (theme === LIGHT_THEME && level < LIGHT_MIN_LUMINANCE) {
    problems.push(`the theme background is not light: its luminance is ${level.toFixed(3)}`);
  }
  if (theme === DARK_THEME && level > DARK_MAX_LUMINANCE) {
    problems.push(`the theme background is not dark: its luminance is ${level.toFixed(3)}`);
  }
  return problems;
}

function restSelectionProblems(ids: string[], names: string): string[] {
  const problems: string[] = [];
  if (ids[0] !== 'translate') {
    problems.push(`the visible icons are ${names}, so Translate is not the first`);
  }
  if (!ids.includes('copyLink')) {
    problems.push('Copy link is not visible');
  }
  if (!ids.includes('siteControls')) {
    problems.push('Site controls is not visible');
  }
  const tail = ids.slice(-2);
  if (tail.length === 2 && (tail[0] !== 'copyLink' || tail[1] !== 'siteControls')) {
    problems.push(`the visible icons are ${names}, not Translate, any extensions, Copy link and Site controls`);
  }
  if (ids.slice(1, -2).some((id) => KNOWN_ICONS.has(id))) {
    problems.push(`the visible icons are ${names}, with a known icon between Translate and Copy link`);
  }
  return problems;
}

function selectionProblems(icons: IconReading[], scene: Scene): string[] {
  const ids = icons.map(({ id }) => id);
  const names = icons.map(({ name }) => name).join(', ') || 'none';
  if (scene === 'rest') {
    return restSelectionProblems(ids, names);
  }
  const expected = ['translate', 'copyLink', 'info'];
  return JSON.stringify(ids) === JSON.stringify(expected)
    ? []
    : [`the visible icons are ${names}, not Translate, Copy link and Site information`];
}

function rowProblems(icons: IconReading[]): string[] {
  const centers = icons.map((icon) => centerY(boxOf(icon)));
  const first = centers[0] ?? 0;
  return centers.every((center) => closeTo(center, first, TOLERANCE))
    ? []
    : [`the icons are not on one row: their centres are at ${centers.map((center) => center.toFixed(1)).join(', ')}`];
}

function stepProblems(icons: IconReading[]): string[] {
  const boxes = icons.map(boxOf).sort((first, second) => first.left - second.left);
  const gaps = boxes.slice(1).map((box, index) => box.left - (boxes[index]?.right ?? 0));
  const equal = gaps.every((gap) => closeTo(gap, gaps[0] ?? 0, TOLERANCE));
  if (gaps.some((gap) => gap < -TOLERANCE) || !equal || gaps.length === 0) {
    return [`the steps between the icons are not equal: ${gaps.map((gap) => gap.toFixed(1)).join(', ') || 'no gap'}`];
  }
  return [];
}

const KNOWN_ICONS = new Set(['translate', 'copyLink', 'siteControls', 'info']);

function backgroundSource(driver: Driver): string {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  return `getComputedStyle(document.querySelector(${browser})).getPropertyValue('--colorBg').trim()`;
}

function backgroundColorChanged(driver: Driver, previous: string): string {
  return `${backgroundSource(driver)} !== ${quoteForJavaScriptSource(previous)}`;
}

type DrawingCheck = (icon: IconReading, drawing: Drawing) => string | null;

const DRAWING_CHECKS: readonly DrawingCheck[] = [
  (icon: IconReading, drawing: Drawing): string | null => {
    const expected = icon.id === 'info' ? FILLED_LIGHTHOUSE_PARTS : 0;
    return drawing.fills.length === expected ? null : `the ${icon.name} drawing has ${drawing.fills.length} filled parts, not ${expected}`;
  },
  (icon: IconReading, drawing: Drawing): string | null =>
    drawing.fills.every((fill) => fill === drawing.color)
      ? null
      : `the filled parts of the ${icon.name} drawing are ${drawing.fills.join(', ')}, its strokes ${drawing.color}`,
  (icon: IconReading, drawing: Drawing): string | null =>
    drawing.viewBox === `0 0 ${DRAWING_SIZE} ${DRAWING_SIZE}` ? null : `the ${icon.name} drawing viewBox is ${String(drawing.viewBox)}`,
  (icon: IconReading, drawing: Drawing): string | null => (drawing.stroke === 'currentColor' ? null : `the ${icon.name} drawing stroke is ${String(drawing.stroke)}`),
  (icon: IconReading, drawing: Drawing): string | null =>
    drawing.strokeWidth !== null && closeTo(Number(drawing.strokeWidth), STROKE_WIDTH, 0.05)
      ? null
      : `the ${icon.name} drawing stroke width is ${String(drawing.strokeWidth)}`,
  (icon: IconReading, drawing: Drawing): string | null => (drawing.fill === 'none' ? null : `the ${icon.name} drawing fill is ${String(drawing.fill)}`),
  (icon: IconReading, drawing: Drawing): string | null => (drawing.linecap === 'round' ? null : `the ${icon.name} drawing line cap is ${String(drawing.linecap)}`),
  (icon: IconReading, drawing: Drawing): string | null => (drawing.linejoin === 'round' ? null : `the ${icon.name} drawing line join is ${String(drawing.linejoin)}`),
  (icon: IconReading, drawing: Drawing): string | null =>
    drawing.hidden === 'true' ? null : `the ${icon.name} drawing is not hidden from assistive technology`,
  (icon: IconReading, drawing: Drawing): string | null =>
    drawing.paths > 0 && drawing.emptyPaths === 0
      ? null
      : `the ${icon.name} drawing has ${drawing.paths} paths, ${drawing.emptyPaths} empty`,
  (icon: IconReading, drawing: Drawing): string | null =>
    closeTo(widthOf(drawing.box), DRAWING_SIZE, SIZE_TOLERANCE) &&
    closeTo(heightOf(drawing.box), DRAWING_SIZE, SIZE_TOLERANCE)
      ? null
      : `the ${icon.name} drawing is ${widthOf(drawing.box).toFixed(1)}×${heightOf(drawing.box).toFixed(1)}, not ${DRAWING_SIZE}×${DRAWING_SIZE}`,
];

function boxProblems(icon: IconReading, drawing: Drawing): string[] {
  const box = boxOf(icon);
  const problems: string[] = [];
  if (!closeTo(widthOf(box), BUTTON_SIZE, SIZE_TOLERANCE) || !closeTo(heightOf(box), BUTTON_SIZE, SIZE_TOLERANCE)) {
    problems.push(`the ${icon.name} button is ${widthOf(box).toFixed(1)}×${heightOf(box).toFixed(1)}, not ${BUTTON_SIZE}×${BUTTON_SIZE}`);
  }
  if (!closeTo(centerX(drawing.box), centerX(box), SIZE_TOLERANCE) || !closeTo(centerY(drawing.box), centerY(box), SIZE_TOLERANCE)) {
    problems.push(`the ${icon.name} drawing is not centred in its button`);
  }
  return problems;
}

function drawingProblems(icon: IconReading): string[] {
  const drawing = icon.drawing;
  if (drawing === null) {
    return [`the ${icon.name} icon has no drawing`];
  }
  const checks = DRAWING_CHECKS.map((check) => check(icon, drawing)).filter((problem): problem is string => problem !== null);
  return [...checks, ...boxProblems(icon, drawing)];
}

function colorDistance(first: Rgba, second: Rgba): number {
  return Math.max(...[0, 1, 2].map((channel) => Math.abs((first[channel] ?? 0) - (second[channel] ?? 0))));
}

function restingContrastProblems(icon: IconReading): string[] {
  if (icon.color === null || icon.backdrop === null) {
    return [`the ${icon.name} icon has no readable color`];
  }
  const ratio = ratioOf(icon.color, icon.backdrop);
  return ratio < MIN_ICON_CONTRAST ? [`the ${icon.name} icon contrast is ${ratio.toFixed(2)}:1, under ${MIN_ICON_CONTRAST}:1`] : [];
}

function litContrastProblems(icon: IconReading): string[] {
  if (icon.id !== 'translate') {
    return [];
  }
  if (icon.lit === null) {
    return ['the Translate icon has no lit reading'];
  }
  const problems: string[] = [];
  const ratio = ratioOf(icon.lit.color, icon.lit.backdrop);
  if (ratio < MIN_ICON_CONTRAST) {
    problems.push(`the lit Translate icon contrast is ${ratio.toFixed(2)}:1, under ${MIN_ICON_CONTRAST}:1`);
  }
  if (icon.color !== null && colorDistance(icon.color, icon.lit.color) < LIT_COLOR_DISTANCE) {
    problems.push('the lit Translate icon keeps the rest color');
  }
  return problems;
}

function contrastProblems(icon: IconReading): string[] {
  return [...restingContrastProblems(icon), ...litContrastProblems(icon)];
}

function summaryOf(theme: string, state: string, icons: IconReading[]): string {
  const parts = icons.map((icon) => {
    const rest = icon.color !== null && icon.backdrop !== null ? ratioOf(icon.color, icon.backdrop).toFixed(2) : 'none';
    const lit = icon.id === 'translate' && icon.lit !== null ? `, lit ${ratioOf(icon.lit.color, icon.lit.backdrop).toFixed(2)}` : '';
    return `${icon.name} ${rest}${lit}`;
  });
  return `${theme}, ${state}: ${parts.join('; ')}`;
}

async function checkState(driver: Driver, theme: string, scene: Scene): Promise<void> {
  const state = scene === 'rest' ? 'at rest' : 'with the address open';
  await Promise.all(WAITED_ICONS[scene].map(([, css]) => driver.waitFor(visibleSource(css), ICON_WAIT_MS))).catch(() => undefined);
  const reading = await driver.evaluate<Reading>(READ_SOURCE);
  const visible = reading.icons.filter(({ shown }) => shown);
  const problems = [
    ...themeProblems(reading, theme),
    ...selectionProblems(visible, scene),
    ...visible.flatMap((icon) =>
      KNOWN_ICONS.has(icon.id) ? [...drawingProblems(icon), ...contrastProblems(icon)] : [],
    ),
  ];
  if (visible.length > 0) {
    problems.push(...rowProblems(visible), ...stepProblems(visible));
  }
  if (problems.length > 0) {
    throw new Error(problems.map((problem) => `${theme}, ${state}: ${problem}`).join('; '));
  }
  driver.note(summaryOf(theme, state, visible));
}

const scenario: Scenario = {
  name: 'the address bar icons stay clear in light and dark',
  spec: '119',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        await withThemeCatalog(driver, async () => {
          let previous = '';
          for (const theme of [LIGHT_THEME, DARK_THEME]) {
            await setTheme(driver, theme);
            if (previous !== '') {
              await driver.waitFor(backgroundColorChanged(driver, previous), WAIT_MS);
            }
            await nextFrames(driver);
            previous = await driver.evaluate<string>(backgroundSource(driver));
            await checkState(driver, theme, 'rest');
            await openPanel(driver);
            try {
              await checkState(driver, theme, 'open');
            } finally {
              await closePanel(driver);
            }
          }
        });
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
