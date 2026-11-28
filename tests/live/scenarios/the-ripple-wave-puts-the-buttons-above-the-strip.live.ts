import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectShown, RIPPLE } from './toolbar.js';

const scenario: Scenario = {
  name: 'the ripple wave puts the buttons above the strip',
  spec: '074',
  run: (driver) =>
    expectShown(driver, 'ripple', RIPPLE, {
      before: ['WorkspaceButton@row', 'TabsTrash@group0', 'TabButton@group0'],
      after: [],
    }),
};

export default scenario;
