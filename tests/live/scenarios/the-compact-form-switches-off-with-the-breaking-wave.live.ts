import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BOTTOM_FOOTER, WAVE, CompactBar } from './compactBar.js';
import { Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const MANUAL: ToolbarLists = { before: ['TabButton'], after: ['NewTab'] };

async function expectVivaldisRows(driver: Driver, how: string): Promise<void> {
  const column = driver.selector('tabsContainer');
  const state = await driver.evaluate<{ last: boolean; position: string; style: string | null; marker: string | null }>(`(() => {
    const footer = document.querySelector(${JSON.stringify(BOTTOM_FOOTER)});
    const container = document.querySelector(${JSON.stringify(column)});
    return {
      last: container.lastElementChild === footer,
      position: getComputedStyle(footer).position,
      style: footer.getAttribute('style'),
      marker: document.body.getAttribute('data-vivarcdi-wave'),
    };
  })()`);
  const problems = [
    ...(state.marker === WAVE ? [`the body still carries ${WAVE}`] : []),
    ...(state.last ? [] : ['the archive footer is not the last child of the tab column']),
    ...(state.position === 'absolute' ? ['the archive footer is still absolutely positioned'] : []),
    ...(state.style ? [`the archive footer keeps the inline style ${state.style}`] : []),
  ];
  if (problems.length > 0) {
    throw new Error(`${how}: ${problems.join('; ')}`);
  }
}

const scenario: Scenario = {
  name: 'the compact form switches off with the breaking wave',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      await bar.expectOneRow();
      const toolbars = new Toolbars(driver);
      await toolbars.choose('still-water');
      await driver.waitFor(`document.body.getAttribute('data-vivarcdi-wave') !== ${quoteForJavaScriptSource(WAVE)}`);
      await expectVivaldisRows(driver, 'after Still water');
      await toolbars.choose(WAVE);
      await driver.waitFor(`document.body.getAttribute('data-vivarcdi-wave') === ${quoteForJavaScriptSource(WAVE)}`);
      await toolbars.write(MANUAL);
      await driver.waitFor(`document.body.getAttribute('data-vivarcdi-wave') !== ${quoteForJavaScriptSource(WAVE)}`);
      await expectVivaldisRows(driver, 'after a manual edit');
    }),
};

export default scenario;
