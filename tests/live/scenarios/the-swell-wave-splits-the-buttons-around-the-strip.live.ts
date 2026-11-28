import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectShown, SWELL } from './toolbar.js';

const scenario: Scenario = {
  name: 'the swell wave splits the buttons around the strip',
  spec: '074',
  run: (driver) =>
    expectShown(driver, 'swell', SWELL, {
      before: ['WorkspaceButton@row', 'SyncedTabs@group0'],
      after: ['TabsTrash@group0', 'NewTab@row'],
    }),
};

export default scenario;
