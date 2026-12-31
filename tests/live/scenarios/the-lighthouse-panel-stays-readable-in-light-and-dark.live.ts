import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { navigate, START_PAGE } from './addressActions.js';
import { FOOTER, onWebPageWithFixture, openTileMenu, WEB_PAGE } from './lighthousePanel.js';
import { closeSiteControls, CONTROLS_PANEL, openSiteControls } from './siteControls.js';
import type { Fixture } from './siteControls.js';
import {
  closeSiteDataDialog,
  openSiteDataDialog,
  showsOwnSiteDataDialog,
  siteDataLoaded,
} from './siteDataDialog.js';
import { contrast, DARK_THEME, LIGHT_THEME, nextFrames, overBackground, setTheme, withThemeCatalog } from './vivaldiSkin.js';
import type { Rgba } from './vivaldiSkin.js';

interface Painted {
  what: string;
  least: number;
  color: Rgba;
  ground: Rgba;
}

const TEXT = 4.5;
const MARK = 3;

const READ = `(() => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const resolve = (value) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = '#000000';
    canvas.fillStyle = value;
    canvas.fillRect(0, 0, 1, 1);
    return Array.from(canvas.getImageData(0, 0, 1, 1).data);
  };
  const over = (front, back, strength = 1) => {
    const share = (front[3] / 255) * strength;
    return [0, 1, 2].map((i) => front[i] * share + back[i] * (1 - share)).concat(255);
  };
  const panel = document.querySelector(${JSON.stringify(CONTROLS_PANEL)});
  const footer = panel.querySelector('section[data-vivarcdi-section="footer"]');
  const water = ['::before', '::after'].map((layer) => getComputedStyle(footer, layer));
  const surface = resolve(getComputedStyle(panel).backgroundColor);
  const groundOf = (element) => {
    const layers = [];
    for (let node = element; node !== null && node !== panel; node = node.parentElement) {
      layers.unshift(resolve(getComputedStyle(node).backgroundColor));
    }
    let ground = surface;
    const box = element.getBoundingClientRect();
    if (footer.contains(element) && box.bottom > footer.getBoundingClientRect().bottom - parseFloat(water[0].height)) {
      for (const layer of water) ground = over(resolve(layer.backgroundColor), ground, parseFloat(layer.opacity));
    }
    return layers.reduce((under, layer) => over(layer, under), ground);
  };
  const strengthOf = (element) => {
    let strength = 1;
    for (let node = element; node !== null && node !== panel; node = node.parentElement) {
      strength *= parseFloat(getComputedStyle(node).opacity);
    }
    return strength;
  };
  const name = (element) => (element.closest('[aria-label]')?.getAttribute('aria-label') ?? '') + ' "' + element.textContent.trim().slice(0, 40) + '"';
  const found = [];
  const add = (element, what, least, color, ground = groundOf(element)) =>
    found.push({ what, least, color: over(resolve(color), ground, strengthOf(element)), ground });
  for (const element of panel.querySelectorAll('*')) {
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    if (element instanceof SVGElement) {
      if (element.tagName !== 'svg') continue;
      add(element.parentElement, 'the drawing in ' + name(element.parentElement), ${MARK}, getComputedStyle(element).color);
    } else if ([...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '')) {
      add(element, 'the text of ' + name(element), ${TEXT}, getComputedStyle(element).color);
    }
  }
  for (const toggle of panel.querySelectorAll('[role="switch"]')) {
    const track = toggle.querySelector('[data-vivarcdi-track]');
    const knob = getComputedStyle(track, '::after').backgroundColor;
    const fill = resolve(getComputedStyle(track).backgroundColor);
    const ground = groundOf(toggle);
    add(toggle, 'the switch of ' + name(toggle), ${MARK}, getComputedStyle(track).backgroundColor, ground);
    add(toggle, 'the knob of ' + name(toggle), ${MARK}, knob, over(fill, ground));
  }
  for (const tile of panel.querySelectorAll('[data-vivarcdi-extension-tile][data-vivarcdi-off]')) {
    if (tile.checkVisibility()) add(tile, 'the cross of ' + name(tile), ${MARK}, getComputedStyle(tile, '::before').backgroundColor);
  }
  const alert = document.createElement('span');
  alert.style.color = 'var(--vivarcdi-panel-alert-text)';
  panel.append(alert);
  add(alert, 'the alert text', ${TEXT}, getComputedStyle(alert).color);
  alert.remove();
  return found;
})()`;

async function problemsOf(driver: Driver, where: string): Promise<string[]> {
  await nextFrames(driver);
  const painted = await driver.evaluate<Painted[]>(READ);
  if (painted.length === 0) {
    return [`${where}: nothing to measure`];
  }
  return painted.flatMap(({ what, least, color, ground }) => {
    const ratio = contrast(overBackground(color, ground), ground);
    return ratio >= least ? [] : [`${where}: ${what} is ${ratio.toFixed(2)}:1, under ${least}:1`];
  });
}

async function turnedOff(driver: Driver, fixture: Fixture): Promise<void> {
  await driver.evaluate(`new Promise((resolve) => chrome.management.setEnabled(${JSON.stringify(fixture.id)}, false, () => resolve(true)))`);
}

async function measureTheme(driver: Driver, fixture: Fixture, theme: string): Promise<string[]> {
  await setTheme(driver, theme);
  await navigate(driver, WEB_PAGE);
  await openSiteControls(driver);
  await driver.waitForElement(`${FOOTER} button`);
  await driver.waitForElement(fixture.tile);
  const problems = await problemsOf(driver, `${theme}, web page`);
  if (await showsOwnSiteDataDialog(driver)) {
    await openSiteDataDialog(driver);
    await siteDataLoaded(driver);
    problems.push(...(await problemsOf(driver, `${theme}, site data dialog`)));
    await closeSiteDataDialog(driver);
  }
  await openTileMenu(driver, fixture);
  problems.push(...(await problemsOf(driver, `${theme}, turned off and menu`)));
  await closeSiteControls(driver);
  await navigate(driver, START_PAGE);
  await openSiteControls(driver);
  await driver.waitForElement(`${CONTROLS_PANEL} [aria-disabled="true"]`);
  problems.push(...(await problemsOf(driver, `${theme}, start page`)));
  await closeSiteControls(driver);
  return problems;
}

const scenario: Scenario = {
  name: 'the lighthouse panel stays readable in light and dark',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async (fixture) => {
      await turnedOff(driver, fixture);
      await withThemeCatalog(driver, async () => {
        const problems: string[] = [];
        for (const theme of [LIGHT_THEME, DARK_THEME]) {
          problems.push(...(await measureTheme(driver, fixture, theme)));
        }
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      });
    }),
};

export default scenario;
