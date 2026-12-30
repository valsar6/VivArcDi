import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { rectOf } from './addressPopups.js';
import { FOOTER, onWebPageWithFixture, openTileMenu } from './lighthousePanel.js';
import { gridProblem } from './popupWindows.js';
import { CONTROLS_PANEL, EXTENSION_MENU, openSiteControls } from './siteControls.js';

const WIDTH = 300;
const RADIUS = '32px';
const TOLERANCE = 0.5;

const SECTION_TOPS = `Array.from(document.querySelectorAll(${JSON.stringify(`${CONTROLS_PANEL} section`)}),
  (section) => Math.round(section.offsetTop))`;

const RINGS = `(() => {
  const problems = [];
  for (const button of document.querySelectorAll(${JSON.stringify(`${CONTROLS_PANEL} button`)})) {
    if (!button.checkVisibility()) continue;
    button.focus({ focusVisible: true });
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(button);
    const name = button.getAttribute('aria-label') ?? button.textContent.trim();
    if (outlineStyle === 'none' || parseFloat(outlineWidth) === 0) problems.push(name + ' shows no focus ring');
    else if (parseFloat(outlineOffset) > -parseFloat(outlineWidth)) problems.push('the focus ring of ' + name + ' leaves it');
  }
  return problems;
})()`;

async function sizeProblems(driver: Driver): Promise<string[]> {
  const { left, right } = await rectOf(driver, CONTROLS_PANEL);
  const width = right - left;
  const radius = await driver.evaluate<string>(`getComputedStyle(document.querySelector(${JSON.stringify(CONTROLS_PANEL)})).borderTopLeftRadius`);
  return [
    ...(Math.abs(width - WIDTH) <= TOLERANCE ? [] : [`the panel is ${width} px wide, not ${WIDTH}`]),
    ...(radius === RADIUS ? [] : [`the corners of the panel have a radius of ${radius}, not ${RADIUS}`]),
  ];
}

async function menuProblems(driver: Driver): Promise<string[]> {
  const panel = await rectOf(driver, CONTROLS_PANEL);
  const menu = await rectOf(driver, EXTENSION_MENU);
  const inside =
    menu.left >= panel.left - TOLERANCE &&
    menu.top >= panel.top - TOLERANCE &&
    menu.right <= panel.right + TOLERANCE &&
    menu.bottom <= panel.bottom + TOLERANCE;
  const covered = await gridProblem(driver, EXTENSION_MENU);
  return [...(inside ? [] : ['the tile menu leaves the panel']), ...(covered ? [covered] : [])];
}

const scenario: Scenario = {
  name: 'the lighthouse panel keeps its menu and focus rings inside',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async (fixture) => {
      await openSiteControls(driver);
      await driver.waitForElement(fixture.tile);
      await driver.waitForElement(FOOTER);
      const tops = await driver.evaluate<number[]>(SECTION_TOPS);
      const problems = await sizeProblems(driver);
      await openTileMenu(driver, fixture);
      problems.push(...(await menuProblems(driver)));
      if (JSON.stringify(await driver.evaluate<number[]>(SECTION_TOPS)) !== JSON.stringify(tops)) {
        problems.push('the tile menu moves the sections');
      }
      await driver.press('Tab');
      problems.push(...(await driver.evaluate<string[]>(RINGS)));
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
