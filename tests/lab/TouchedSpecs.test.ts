import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScenarioImports, TouchedSpecs } from '../../scripts/lab/TouchedSpecs.js';
import type { ScenarioSource } from '../../scripts/lab/TouchedSpecs.js';

const ONLY_SCRIPTS = "import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';\n";

const scenarios: ScenarioSource[] = [
  { file: 'x.live.ts', name: 'x', spec: '097', text: ONLY_SCRIPTS },
  { file: 'ends.live.ts', name: 'ends', spec: '105', text: `${ONLY_SCRIPTS}import { fixedEnds } from './fixedEnds.js';\n` },
  { file: 'lonely.live.ts', name: 'lonely', spec: '053', text: ONLY_SCRIPTS },
];

const helpers = new Map([
  ['column.ts', "import type { Driver } from '../../../scripts/live/Driver.js';\n"],
  ['fixedEnds.ts', "import {\n  column,\n  TOLERANCE,\n} from './column.js';\n"],
  ['other.ts', "import { settle } from './addressPopups.js';\n"],
]);

test('a pull request selects the specs of its spec folders and scenarios', () => {
  const changed = [
    'specs/080-address-field/spec.md',
    'tests/live/scenarios/x.live.ts',
    'src/modules/a.ts',
    'tests/live/scenarios/deleted.live.ts',
    'docs/manual.md',
    'specs/README.md',
  ];

  assert.deepEqual(TouchedSpecs.of(changed, scenarios, helpers), ['080', '097']);
  assert.deepEqual(TouchedSpecs.of(['specs/097-x/design.md', 'tests/live/scenarios/x.live.ts'], scenarios, helpers), ['097']);
});

test('a scenario helper selects the scenarios that import it', () => {
  assert.deepEqual(TouchedSpecs.of(['tests/live/scenarios/column.ts'], scenarios, helpers), ['105']);
  assert.deepEqual(TouchedSpecs.of(['tests/live/scenarios/fixedEnds.ts'], scenarios, helpers), ['105']);
  assert.deepEqual(TouchedSpecs.of(['tests/live/scenarios/other.ts'], scenarios, helpers), []);
  assert.deepEqual(TouchedSpecs.of(['scripts/live/Driver.ts'], scenarios, helpers), []);
});

test('scenario imports include multi-line and side-effect imports', () => {
  const text = [
    "import type { Driver } from '../../../scripts/live/Driver.js';",
    "import { a } from './a.js';",
    'import {',
    '  b,',
    '  c,',
    "} from './b-c.helper.js';",
    "import './side.js';",
    "import { d } from '../../../src/d.js';",
  ].join('\n');

  assert.deepEqual(ScenarioImports.of(text), ['a.ts', 'b-c.helper.ts', 'side.ts']);
});
