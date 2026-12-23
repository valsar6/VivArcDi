import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closePageTabs, COUNT_TITLE, describe, layoutOf, MINUS, overlaps, PINNED_TILES, pinPage, startTitleSite, TILE_WAIT_MS, waitForDot, withUnreadDot } from './unreadDot.js';

const scenario: Scenario = {
  name: 'the dot keeps clear of the minus under the pointer',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      try {
        const id = await pinPage(driver, site.page);
        const tile = `${PINNED_TILES} [data-vivarcdi-tile="${id}"]`;
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile, true);
        await driver.hover(tile);
        await driver
          .waitFor(`(() => { const box = document.querySelector(${JSON.stringify(`${tile} ${MINUS}`)})?.getBoundingClientRect(); return box !== undefined && box.width > 0 && box.height > 0; })()`, TILE_WAIT_MS)
          .catch(() => Promise.reject(new Error('the pinned minus shows no box while the pointer is over the tile')));
        const { tile: size, dot, others } = await layoutOf(driver, tile);
        const minus = others.find(({ name }) => name === 'the pinned minus');
        if (minus === undefined) {
          throw new Error(`the pinned tile (${size.width}x${size.height}) shows no minus under the pointer; the dot is at ${describe(dot)}`);
        }
        if (overlaps(dot, minus.box)) {
          throw new Error(`the dot (${describe(dot)}) overlaps the pinned minus (${describe(minus.box)}) on the ${size.width}x${size.height} tile`);
        }
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        await site.close();
      }
    }),
};

export default scenario;
