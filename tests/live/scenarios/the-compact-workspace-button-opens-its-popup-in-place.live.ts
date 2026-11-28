import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { CompactBar } from './compactBar.js';
import type { Box } from './compactBar.js';

const TOLERANCE = 1;
const ANCHOR_GAP = 16;

interface Placement {
  popup: Box;
  button: Box;
  window: { width: number; height: number };
}

const PLACEMENT = (popup: string, button: string): string => `(() => {
  const box = (css) => { const { x, y, width, height } = document.querySelector(css).getBoundingClientRect(); return { x, y, width, height }; };
  return { popup: box(${JSON.stringify(popup)}), button: box(${JSON.stringify(button)}), window: { width: innerWidth, height: innerHeight } };
})()`;

function problemsOf({ popup, button, window }: Placement): string[] {
  const inside = popup.x >= -TOLERANCE && popup.y >= -TOLERANCE && popup.x + popup.width <= window.width + TOLERANCE && popup.y + popup.height <= window.height + TOLERANCE;
  const gap = Math.min(Math.abs(button.y - (popup.y + popup.height)), Math.abs(popup.y - (button.y + button.height)));
  const centre = button.x + button.width / 2;
  return [
    ...(inside ? [] : [`the popup (${JSON.stringify(popup)}) is outside the window (${JSON.stringify(window)})`]),
    ...(gap <= ANCHOR_GAP ? [] : [`the popup (${JSON.stringify(popup)}) is ${Math.round(gap)} px from the button (${JSON.stringify(button)})`]),
    ...(popup.x - TOLERANCE <= centre && centre <= popup.x + popup.width + TOLERANCE ? [] : [`the popup (${JSON.stringify(popup)}) does not span the middle of the button (${JSON.stringify(button)})`]),
  ];
}

const scenario: Scenario = {
  name: 'the compact workspace button opens its popup in place',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      await bar.expectOneRow();
      const button = `${driver.selector('toolbarAfter')} ${driver.selector('workspaceMenuButton')}`;
      const popup = driver.selector('workspacePopup');
      try {
        await driver.click(button);
        await driver.waitForElement(popup);
        const problems = problemsOf(await driver.evaluate<Placement>(PLACEMENT(popup, button)));
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      } finally {
        await driver.press('Escape');
      }
    }),
};

export default scenario;
