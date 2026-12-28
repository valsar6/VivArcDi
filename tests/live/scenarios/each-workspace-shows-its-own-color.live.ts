import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { selectWorkspace } from './narrowBar.js';
import { choosePreset, windowColors, withSpaceColors } from './spaceTheme.js';

const FIRST = 'Lab One';
const SECOND = 'Lab Two';

async function colorWith(driver: Driver, workspace: string, preset: string): Promise<string> {
  await selectWorkspace(driver, workspace);
  await choosePreset(driver, preset);
  const { palette, space } = await windowColors(driver);
  if (palette !== 'space') {
    throw new Error(`${workspace} shows the palette ${String(palette)} after ${preset} was chosen`);
  }
  return space;
}

async function expectColor(driver: Driver, workspace: string, space: string): Promise<void> {
  await selectWorkspace(driver, workspace);
  await driver.waitFor(`document.querySelector('#browser').style.getPropertyValue('--vivarcdi-space') === ${quoteForJavaScriptSource(space)}`);
}

const scenario: Scenario = {
  name: 'each workspace shows its own color',
  spec: '019',
  run: async (driver) => {
    await withSpaceColors(driver, [FIRST, SECOND], async () => {
      const pink = await colorWith(driver, FIRST, 'Pink');
      const blue = await colorWith(driver, SECOND, 'Blue');
      if (pink === blue) {
        throw new Error(`both workspaces show ${pink}`);
      }
      await expectColor(driver, FIRST, pink);
      await expectColor(driver, SECOND, blue);
      await selectWorkspace(driver, null);
      const { palette, space } = await windowColors(driver);
      if (palette === 'space' || space === pink || space === blue) {
        throw new Error(`outside every workspace the window shows ${space} of the palette ${String(palette)}`);
      }
    });
  },
};

export default scenario;
