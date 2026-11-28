import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BREAKING_WAVE, expectShown } from './toolbar.js';

const scenario: Scenario = {
  name: 'the breaking wave puts every button below the strip',
  spec: '074',
  run: (driver) =>
    expectShown(driver, 'breaking-wave', BREAKING_WAVE, {
      before: [],
      after: ['TabsTrash@group0', 'WorkspaceButton@row', 'NewTab@row'],
    }),
};

export default scenario;
