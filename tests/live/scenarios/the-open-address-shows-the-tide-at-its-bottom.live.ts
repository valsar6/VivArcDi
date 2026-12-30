import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel } from './addressEdit.js';
import { rectOf } from './addressPopups.js';
import { ADDRESS_INPUT, failOn, typeForSuggestions, visitPages } from './openAddress.js';
import { DARK_THEME, LIGHT_THEME, MIN_CONTRAST, contrast, nextFrames, overBackground, setTheme, withThemeCatalog } from './vivaldiSkin.js';
import type { Rgba } from './vivaldiSkin.js';

interface Layer {
  height: number;
  bottom: number;
  opacity: number;
  animation: string;
  transition: string;
  hits: string;
  masked: boolean;
  color: Rgba;
}

interface Tide {
  layers: Layer[];
  highlight: Rgba;
  surface: Rgba;
  text: Rgba;
  hit: boolean;
}

const WATER_HEIGHT = 24;
const BORDER = 1;
const HIT_INSET = 6;

const READ_TIDE = `(() => {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const solid = (value) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = value; pen.fillRect(0, 0, 1, 1); return Array.from(pen.getImageData(0, 0, 1, 1).data); };
  const panel = document.querySelector(${quoteForJavaScriptSource(PANEL)});
  const box = panel.getBoundingClientRect();
  const probe = document.createElement('i');
  panel.append(probe);
  probe.style.color = 'var(--colorHighlightBg)';
  const highlight = solid(getComputedStyle(probe).color);
  probe.remove();
  const layers = ['::before', '::after'].map((name) => {
    const style = getComputedStyle(panel, name);
    return { height: style.content === 'none' ? 0 : parseFloat(style.height) || 0, bottom: parseFloat(style.bottom), opacity: parseFloat(style.opacity),
      animation: style.animationName, transition: style.transitionDuration, hits: style.pointerEvents, masked: style.maskImage !== 'none', color: solid(style.backgroundColor) };
  });
  const under = document.elementFromPoint(box.left + box.width / 2, box.bottom - ${HIT_INSET});
  return { layers, highlight, surface: solid(getComputedStyle(panel).backgroundColor), text: solid(getComputedStyle(document.querySelector(${quoteForJavaScriptSource(ADDRESS_INPUT)})).color), hit: under !== null && panel.contains(under) };
})()`;

function layerProblems(layer: Layer, index: number, highlight: Rgba): string[] {
  const checks: Array<[boolean, string]> = [
    [layer.height === WATER_HEIGHT, `is ${layer.height} px high, not ${WATER_HEIGHT}`],
    [layer.bottom === 0, `is ${layer.bottom} px from the bottom`],
    [layer.opacity > 0 && layer.opacity < 1, `has an opacity of ${layer.opacity}`],
    [layer.animation === 'none' && /^0s(, 0s)*$/.test(layer.transition), 'moves'],
    [layer.hits === 'none', 'takes the pointer'],
    [layer.masked, 'has no wave'],
    [layer.color.join() === highlight.join(), `is ${layer.color.join()}, not the highlight ${highlight.join()}`],
  ];
  return checks.filter(([right]) => !right).map(([, problem]) => `the water layer ${index + 1} ${problem}`);
}

function wetSurface({ layers, surface }: Tide): Rgba {
  return layers.reduce<Rgba>((under, { color, opacity }) => overBackground([color[0], color[1], color[2], opacity * 255], under), surface);
}

function tideProblems(tide: Tide): string[] {
  const problems = tide.layers.flatMap((layer, index) => layerProblems(layer, index, tide.highlight));
  const ratio = contrast(tide.text, wetSurface(tide));
  if (ratio < MIN_CONTRAST) {
    problems.push(`the address over the water has a contrast of ${ratio.toFixed(2)}:1`);
  }
  if (!tide.hit) {
    problems.push('the bottom of the panel is not the panel');
  }
  return problems;
}

async function listProblems(driver: Driver): Promise<string[]> {
  const list = await typeForSuggestions(driver);
  const rows = await rectOf(driver, `${driver.selector('omniDropdown')} .OmniDropdown-Collection`);
  const panel = await rectOf(driver, PANEL);
  const surface = panel.bottom - BORDER - WATER_HEIGHT;
  return rows.bottom > surface + BORDER
    ? [`the list ends at ${rows.bottom.toFixed(1)}, in the water that starts at ${surface.toFixed(1)} (list ${JSON.stringify(list)})`]
    : [];
}

async function checkTheme(driver: Driver, theme: string): Promise<void> {
  await setTheme(driver, theme);
  await nextFrames(driver);
  await openPanel(driver);
  try {
    const tide = await driver.evaluate<Tide>(READ_TIDE);
    failOn([...tideProblems(tide), ...(await listProblems(driver))], `the open address on ${theme}`);
    driver.note(`${theme}: address over the water ${contrast(tide.text, wetSurface(tide)).toFixed(2)}:1`);
  } finally {
    await closePanel(driver);
  }
}

const scenario: Scenario = {
  name: 'the open address shows the tide at its bottom',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await visitPages(driver);
      await withThemeCatalog(driver, async () => {
        await checkTheme(driver, LIGHT_THEME);
        await checkTheme(driver, DARK_THEME);
      });
    });
  },
};

export default scenario;
