import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab } from './savedTab.js';
import { closeDraggedTab, dropIntoFavorites, needSystemPointer, openDraggedTab, type DraggedTab } from './systemDrag.js';
import { createTile } from './tile.js';

const EXISTING = 'https://example.com/#087-sideways-second-existing';
const DROPPED = ['https://example.com/#087-first', 'https://example.com/#087-second'];

const scenario: Scenario = {
  name: 'a second tab dragged sideways also stays in its window',
  spec: '087',
  run: async (driver) => {
    needSystemPointer();
    const existing = await createTile(driver, EXISTING);
    const tabs: DraggedTab[] = [];
    try {
      for (const url of DROPPED) {
        tabs.push(await openDraggedTab(driver, url));
      }
      for (const tab of tabs) {
        await dropIntoFavorites(driver, tab);
      }
    } finally {
      for (const tab of tabs) {
        await closeDraggedTab(driver, tab);
      }
      await removeSavedTab(driver, existing);
    }
  },
};

export default scenario;
