import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { containerSelector, PEEK_SPEC, webviewOf, withPeek } from './peekLab.js';

interface Look {
  background: string;
  pageVisible: boolean;
  coversPageArea: boolean;
  panelSmaller: boolean;
  topLayer: boolean;
}

const scenario: Scenario = {
  name: 'the page behind a peek stays visible and dimmed',
  spec: PEEK_SPEC,
  run: (driver) =>
    withPeek(driver, async ({ sourceId }) => {
      const look = await driver.evaluate<Look>(`(() => {
        const container = document.querySelector(${JSON.stringify(containerSelector(driver))});
        const backdrop = container.querySelector('.vivarcdi-peek-backdrop');
        const panel = container.querySelector('.vivarcdi-peek-panel');
        const page = document.querySelector(${JSON.stringify(webviewOf(driver, sourceId))});
        const area = container.getBoundingClientRect();
        const dim = backdrop.getBoundingClientRect();
        const box = panel.getBoundingClientRect();
        const shown = getComputedStyle(page);
        return {
          background: getComputedStyle(backdrop).backgroundColor,
          pageVisible: shown.display !== 'none' && shown.visibility === 'visible' && shown.opacity === '1' && page.getBoundingClientRect().width > 0,
          coversPageArea: Math.abs(dim.width - area.width) <= 1 && Math.abs(dim.height - area.height) <= 1,
          panelSmaller: box.width < area.width && box.height < area.height,
          topLayer: document.elementFromPoint(area.x + 4, area.y + 4) === backdrop,
        };
      })()`);
      if (look.background !== 'rgba(0, 0, 0, 0.35)') {
        throw new Error(`the dimmed area is ${look.background}, not rgba(0, 0, 0, 0.35)`);
      }
      if (!look.pageVisible) {
        throw new Error(`the page behind the Peek is not visible: ${JSON.stringify(look)}`);
      }
      if (!look.coversPageArea || !look.panelSmaller || !look.topLayer) {
        throw new Error(`the dimmed area does not cover the page area under a smaller panel: ${JSON.stringify(look)}`);
      }
    }),
};

export default scenario;
