import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectEditsKept } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';

const EDITED: ToolbarLists = { before: ['WorkspaceButton', 'FlexibleSpacer', 'TabButton'], after: ['NewTab'] };

const scenario: Scenario = {
  name: 'still water chosen again keeps the edited buttons',
  spec: '074',
  run: (driver) => expectEditsKept(driver, EDITED),
};

export default scenario;
