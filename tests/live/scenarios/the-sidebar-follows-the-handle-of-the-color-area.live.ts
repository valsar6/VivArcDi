import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ACTIVE_WORKSPACE } from './narrowBar.js';
import { closeThemePanel, FIELD, HANDLE, openThemePanel, windowColors, withSpaceColors } from './spaceTheme.js';

const DARK = '.vivarcdi-theme-scheme:nth-child(3)';
const TARGETS = [{ x: 0.3, y: 0.2 }, { x: 0.8, y: 0.1 }];

async function dragHandle(driver: Driver, { x, y }: { x: number; y: number }): Promise<void> {
  const before = await windowColors(driver);
  const point = await driver.evaluate<{ x: number; y: number }>(`(() => {
    const box = document.querySelector('${FIELD}').getBoundingClientRect();
    return { x: box.x + box.width * ${x}, y: box.y + box.height * ${y} };
  })()`);
  await driver.dragToPoint(HANDLE, point, async () => {
    await driver.waitFor(`getComputedStyle(document.querySelector('#browser')).backgroundImage !== ${quoteForJavaScriptSource(before.window)}`);
    const during = await windowColors(driver);
    if (!during.window.includes('gradient') || during.ends.length === 0 || during.ends.some((image) => image !== during.window)) {
      throw new Error(`while the handle moves the window shows ${during.window} and the ends of the tab bar ${JSON.stringify(during.ends)}`);
    }
  });
}

async function expectInk(driver: Driver): Promise<void> {
  const button = quoteForJavaScriptSource(driver.selector('workspaceButton'));
  const { text, ink } = await driver.evaluate<{ text: string; ink: string }>(`(() => {
    const probe = document.createElement('span');
    probe.style.color = document.querySelector('#browser').style.getPropertyValue('--vivarcdi-ink');
    document.body.append(probe);
    const ink = getComputedStyle(probe).color;
    probe.remove();
    return { text: getComputedStyle(document.querySelector(${button})).color, ink };
  })()`);
  if (text !== ink) {
    throw new Error(`on a dark color the workspace button is ${text} and not ${ink}`);
  }
}

const scenario: Scenario = {
  name: 'the sidebar follows the handle of the color area',
  spec: '019',
  run: async (driver) => {
    const workspace = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
    await withSpaceColors(driver, [workspace], async () => {
      await openThemePanel(driver);
      for (const target of TARGETS) {
        await dragHandle(driver, target);
      }
      const { window: light } = await windowColors(driver);
      await driver.click(DARK);
      await driver.waitFor(`getComputedStyle(document.querySelector('#browser')).backgroundImage !== ${quoteForJavaScriptSource(light)}`);
      await expectInk(driver);
      await closeThemePanel(driver);
    });
  },
};

export default scenario;
