import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { CompactBar, WAVE } from './compactBar.js';
import type { ButtonLabels } from './compactBar.js';
import { WAVE_ATTRIBUTE } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const FRAMES = `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`;

const scenario: Scenario = {
  name: 'the compact buttons keep their labels',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      await bar.expectOneRow();
      const compact = await bar.labels();
      try {
        await driver.evaluate(`(async () => { document.body.removeAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}); await ${FRAMES}; return true; })()`);
        const plain = await bar.labels();
        if (JSON.stringify(compact) !== JSON.stringify(plain)) {
          throw new Error(`the labels are ${JSON.stringify(compact)} in the compact form and ${JSON.stringify(plain)} without it`);
        }
      } finally {
        await driver.evaluate(`document.body.setAttribute(${JSON.stringify(WAVE_ATTRIBUTE)}, ${JSON.stringify(WAVE)})`);
      }
      const named: Array<[string, ButtonLabels | null]> = [['archive', compact.archive], ['workspace', compact.workspace], ['new-tab', compact.newTab]];
      for (const [button, labels] of named) {
        if (!labels || labels.name === '') {
          throw new Error(`the ${button} button has no accessible name`);
        }
      }
    }),
};

export default scenario;
