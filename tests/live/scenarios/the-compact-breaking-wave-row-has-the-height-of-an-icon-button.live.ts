import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { buttonsOf, CompactBar, MAX_BUTTON } from './compactBar.js';

const SQUARE_TOLERANCE = 1;
const PADDING = 8;
const NAMES = ['archive', 'workspace', 'new tab'];

const scenario: Scenario = {
  name: 'the compact breaking wave row has the height of an icon button',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      const layout = await bar.layout();
      const problems = buttonsOf(layout).flatMap((box, index) => [
        ...(Math.abs(box.width - box.height) > SQUARE_TOLERANCE ? [`the ${NAMES[index]} button is ${Math.round(box.width)}x${Math.round(box.height)}, not square`] : []),
        ...(box.height > MAX_BUTTON ? [`the ${NAMES[index]} button is ${Math.round(box.height)} px high, over ${MAX_BUTTON}`] : []),
      ]);
      const toolbar = layout.toolbar;
      const first = Math.min(...buttonsOf(layout).map((box) => box.y));
      if (toolbar && first - toolbar.y > PADDING) {
        problems.push(`the row starts ${Math.round(first - toolbar.y)} px above its first button, more than the ${PADDING} px of padding`);
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
