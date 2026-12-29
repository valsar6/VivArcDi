import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { contrast, describeColour, lightestAndDarkest, readDotColours, readThemes, selectTheme, setTheme } from './dotTheme.js';
import type { Theme } from './dotTheme.js';
import { removeSavedTab, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { closePageTabs, COUNT_TITLE, startTitleSite, waitForDot, waitForPageTab, withUnreadDot } from './unreadDot.js';

const MIN_CONTRAST = 3;

async function measure(driver: Driver, tile: string, label: string, theme: Theme): Promise<void> {
  const name = `${label} theme "${theme.name ?? theme.id}" (colorBg ${theme.colorBg})`;
  await selectTheme(driver, theme);
  const { dot, accent, backdrop } = await readDotColours(driver, tile);
  if (dot.join() !== accent.join()) {
    throw new Error(`${name}: the dot is ${describeColour(dot)}, not --colorHighlightBg ${describeColour(accent)}`);
  }
  const ratio = contrast(dot, backdrop);
  if (ratio < MIN_CONTRAST) {
    throw new Error(`${name}: the dot ${describeColour(dot)} has a contrast of ${ratio.toFixed(2)}:1 against ${describeColour(backdrop)}, under ${MIN_CONTRAST}:1`);
  }
  driver.note(`${name}: the dot has a contrast of ${ratio.toFixed(2)}:1`);
}

async function measureThemes(driver: Driver, tile: string, system: Theme[]): Promise<void> {
  const picked = lightestAndDarkest(system);
  if (picked === null) {
    const seen = system.map(({ id, name, colorBg, backgroundImage }) => `${name ?? id} ${colorBg}${backgroundImage ? ' with an image' : ''}`);
    throw new Error(`Vivaldi lists no light and dark theme without a background image: ${seen.join(', ')}`);
  }
  await measure(driver, tile, 'light', picked.lightest);
  await measure(driver, tile, 'dark', picked.darkest);
}

const scenario: Scenario = {
  name: 'the dot takes the accent colour on a light and a dark theme',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      const { system, current, schedule } = await readThemes(driver);
      let tile: SavedTab | null = null;
      try {
        tile = await createTile(driver, site.page);
        await driver.click(tile.row);
        await waitForPageTab(driver, site.page);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile.row, true);
        await measureThemes(driver, tile.row, system);
      } finally {
        await setTheme(driver, current, schedule).catch(() => undefined);
        await closePageTabs(driver, site.page).catch(() => undefined);
        if (tile !== null) {
          await removeSavedTab(driver, tile).catch(() => undefined);
        }
        await site.close();
      }
    }),
};

export default scenario;
