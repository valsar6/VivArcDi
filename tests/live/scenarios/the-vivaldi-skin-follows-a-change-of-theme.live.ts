import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { DARK_THEME, LIGHT_THEME, nextFrames, readSkin, setTheme, skinProblems, storedSkinText, VIVALDI_SKIN, waitForPalette, withStoredSkin, withThemeCatalog } from './vivaldiSkin.js';

function backgroundColorChanged(driver: Driver, previous: string): string {
  const browser = quoteForJavaScriptSource(driver.selector('browser'));
  return `getComputedStyle(document.querySelector(${browser})).getPropertyValue('--colorBg').trim() !== ${quoteForJavaScriptSource(previous)}`;
}

const scenario: Scenario = {
  name: 'the vivaldi skin follows a change of theme',
  spec: '120',
  run: async (driver) => {
    await withStoredSkin(driver, storedSkinText(VIVALDI_SKIN), async () => {
      await waitForPalette(driver, VIVALDI_SKIN);
      await withThemeCatalog(driver, async () => {
        await setTheme(driver, LIGHT_THEME);
        await nextFrames(driver);
        const light = await readSkin(driver);
        if (light.raw === '') {
          throw new Error(`${LIGHT_THEME}: the theme sets no --colorBg on the browser`);
        }
        const lightProblems = skinProblems(light, LIGHT_THEME);
        if (lightProblems.length > 0) {
          throw new Error(lightProblems.join('; '));
        }
        await setTheme(driver, DARK_THEME);
        await driver.waitFor(backgroundColorChanged(driver, light.raw));
        await nextFrames(driver);
        const dark = await readSkin(driver);
        const darkProblems = skinProblems(dark, DARK_THEME);
        if (darkProblems.length > 0) {
          throw new Error(darkProblems.join('; '));
        }
        if (dark.painted.tabBar === light.painted.tabBar || dark.painted.title === light.painted.title) {
          throw new Error(`the sidebar did not change with the theme: tab bar ${light.painted.tabBar} to ${dark.painted.tabBar}, title ${light.painted.title} to ${dark.painted.title}`);
        }
      });
    });
  },
};

export default scenario;
