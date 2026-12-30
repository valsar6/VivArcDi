import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { createSavedTab, removeSavedTab } from './savedTab.js';
import { closeDraggedTab, dropIntoFolders, needSystemPointer, openDraggedTab } from './systemDrag.js';

const EXISTING = 'https://example.com/#087-sideways-folders-existing';
const DROPPED = 'https://example.com/#087-sideways-folders';

const scenario: Scenario = {
  name: 'a tab dragged sideways into the folders stays in its window',
  spec: '087',
  run: async (driver) => {
    needSystemPointer();
    const existing = await createSavedTab(driver, EXISTING);
    try {
      const tab = await openDraggedTab(driver, DROPPED);
      try {
        await dropIntoFolders(driver, tab);
      } finally {
        await closeDraggedTab(driver, tab);
      }
    } finally {
      await removeSavedTab(driver, existing);
    }
  },
};

export default scenario;
