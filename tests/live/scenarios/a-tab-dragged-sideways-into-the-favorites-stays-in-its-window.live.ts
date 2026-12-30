import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab } from './savedTab.js';
import { closeDraggedTab, dropIntoFavorites, needSystemPointer, openDraggedTab } from './systemDrag.js';
import { createTile } from './tile.js';

const EXISTING = 'https://example.com/#087-sideways-favorites-existing';
const DROPPED = 'https://example.com/#087-sideways-favorites';

const scenario: Scenario = {
  name: 'a tab dragged sideways into the favorites stays in its window',
  spec: '087',
  run: async (driver) => {
    needSystemPointer();
    const existing = await createTile(driver, EXISTING);
    try {
      const tab = await openDraggedTab(driver, DROPPED);
      try {
        await dropIntoFavorites(driver, tab);
      } finally {
        await closeDraggedTab(driver, tab);
      }
    } finally {
      await removeSavedTab(driver, existing);
    }
  },
};

export default scenario;
