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
}

async function measureThemes(driver: Driver, tile: string, system: Theme[]): Promise<void> {
  const picked = lightestAndDarkest(system);
  if (picked === null) {
    throw new Error(`Vivaldi lists ${system.length} system themes and fewer than two have a #rrggbb colorBg to tell a light one from a dark one`);
  }
  let measured = 0;
  for (const [label, theme] of [['light', picked.lightest], ['dark', picked.darkest]] as const) {
    if (theme.backgroundImage) {
      driver.note(`the dot contrast was not measured on the ${label} theme "${theme.name ?? theme.id}": it has a background image`);
      continue;
    }
    await measure(driver, tile, label, theme);
    measured++;
  }
  if (measured === 0) {
    throw new Error('both the lightest and the darkest theme have a background image, so no contrast was measured');
  }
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
