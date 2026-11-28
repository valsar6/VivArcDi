import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TOLERANCE } from './column.js';

const FOOTER = '[data-vivarcdi-archive-footer]';
const MAX_SIDE = 36;

interface Box {
  width: number;
  height: number;
  left: number;
}

const scenario: Scenario = {
  name: 'the archive footer is only an icon',
  spec: '077',
  run: async (driver) => {
    await driver.waitForElement(FOOTER);
    const bar = JSON.stringify(driver.selector('tabBar'));
    const measure = (): Promise<Box> => driver.evaluate<Box>(`(() => {
      const footer = document.querySelector('${FOOTER}').getBoundingClientRect();
      const bar = document.querySelector(${bar}).getBoundingClientRect();
      return { width: footer.width, height: footer.height, left: footer.left - bar.left };
    })()`);
    const full = await measure();
    await driver.evaluate(`document.querySelector(${bar}).classList.add('narrow')`);
    let narrow: Box;
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      narrow = await measure();
    } finally {
      await driver.evaluate(`document.querySelector(${bar}).classList.remove('narrow')`);
    }
    for (const [width, box] of [['full', full], ['narrow', narrow]] as const) {
      if (box.width > MAX_SIDE || box.height > MAX_SIDE) {
        throw new Error(`the footer is ${box.width}px by ${box.height}px at the ${width} width, over ${MAX_SIDE}px`);
      }
    }
    if (Math.abs(full.left - narrow.left) > TOLERANCE) {
      throw new Error(`the footer is ${full.left}px from the left edge at the full width and ${narrow.left}px at the narrow width`);
    }
  },
};

export default scenario;
