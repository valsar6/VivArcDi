import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { arrangementOf, describeButtons, buttonsOf, CompactBar, getPref, MIN_BUTTON, NARROW_PREF, outsideTheBar, setPref } from './compactBar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const SETTLED_WIDTH = 48;
const NARROW = '#tabs-tabbar-container.narrow';

const scenario: Scenario = {
  name: 'the compact breaking wave stacks in the narrow tab bar',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      const original = await getPref<boolean>(driver, NARROW_PREF);
      try {
        await setPref(driver, NARROW_PREF, true);
        await bar.waitFor(`document.querySelector(${quoteForJavaScriptSource(NARROW)}) !== null`);
        await bar.waitFor(`document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))}).getBoundingClientRect().width <= ${SETTLED_WIDTH}`);
        const layout = await bar.layout();
        const arrangement = arrangementOf(layout);
        const smallest = Math.min(...buttonsOf(layout).flatMap((box) => [box.width, box.height]));
        const problems = [
          ...outsideTheBar(layout),
          ...(arrangement === 'column' ? [] : [`the buttons are ${arrangement}, not stacked in a column (${describeButtons(layout)})`]),
          ...(smallest < MIN_BUTTON ? [`a button is ${Math.round(smallest)} px, under ${MIN_BUTTON}`] : []),
        ];
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      } finally {
        await setPref(driver, NARROW_PREF, original);
      }
    }),
};

export default scenario;
