import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { arrangementOf, barWidth, buttonsOf, CompactBar, describeButtons, dragBarTo, MIN_BUTTON, outsideTheBar } from './compactBar.js';
import type { Arrangement } from './compactBar.js';

const WIDEST = 600;
const FITS_ON_ONE_ROW = 200;
const NARROWEST = 42;
const WIDTHS = [WIDEST, 360, 280, FITS_ON_ONE_ROW, 140, 100, 0];

function expected(width: number): Arrangement[] {
  if (width >= FITS_ON_ONE_ROW) {
    return ['row'];
  }
  return width <= NARROWEST ? ['column'] : ['row', 'column'];
}

const scenario: Scenario = {
  name: 'the compact breaking wave row survives a resize',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      const original = await barWidth(driver);
      const problems: string[] = [];
      try {
        for (const requested of WIDTHS) {
          const width = await dragBarTo(driver, requested);
          const layout = await bar.layout();
          const arrangement = arrangementOf(layout);
          const smallest = Math.min(...buttonsOf(layout).flatMap((box) => [box.width, box.height]));
          const found = [
            ...outsideTheBar(layout),
            ...(expected(width).includes(arrangement) ? [] : [`the buttons are ${arrangement}, not ${expected(width).join(' or ')} (${describeButtons(layout)})`]),
            ...(smallest < MIN_BUTTON ? [`a button is ${Math.round(smallest)} px, under ${MIN_BUTTON}`] : []),
          ];
          problems.push(...found.map((problem) => `at ${Math.round(width)} px: ${problem}`));
        }
      } finally {
        await dragBarTo(driver, original);
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
