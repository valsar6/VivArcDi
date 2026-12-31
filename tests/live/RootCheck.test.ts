import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PopupGaveUp, ROOT_CHECK_NAME } from '../../scripts/live/checks/RootGate.js';
import type { CheckResult } from '../../scripts/live/Report.js';
import { NotCheckedHere, ScenarioCatalog, ScenarioCheck } from '../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Scenario } from '../../scripts/live/scenarios/ScenarioCatalog.js';
import { scenarioChecks } from '../../scripts/live/scenarios/ScenarioChecks.js';
import type { Session } from '../../scripts/live/Session.js';
import { EXTENSION_POPUP_DEPENDENTS } from './EXTENSION_POPUP_DEPENDENTS.js';

const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), 'scenarios');
const DEPENDENTS = ['dependent one', 'dependent two'];
const SESSION = { driver: { reset: async (): Promise<void> => undefined } } as unknown as Session;

interface Run {
  results: CheckResult[];
  ran: string[];
}

function scenario(name: string, ran: string[], failure?: Error): Scenario {
  return {
    name,
    spec: '046',
    run: async (): Promise<void> => {
      ran.push(name);
      if (failure !== undefined) {
        throw failure;
      }
    },
  };
}

async function runAll(rootFailure?: Error): Promise<Run> {
  const ran: string[] = [];
  const scenarios = [scenario('unrelated', ran), scenario(ROOT_CHECK_NAME, ran, rootFailure), ...DEPENDENTS.map((name) => scenario(name, ran))];
  const { root, others } = scenarioChecks(scenarios, DEPENDENTS);
  const results: CheckResult[] = [];
  for (const check of [...root, ...others]) {
    results.push(...(await check.run(SESSION)));
  }
  return { results, ran };
}

function outcomes(run: Run): Record<string, string> {
  return Object.fromEntries(run.results.map((result) => [result.name, result.outcome]));
}

test('a root cause skips only the listed dependents', async () => {
  const run = await runAll(new PopupGaveUp('unmatched'));
  assert.deepEqual(outcomes(run), { [ROOT_CHECK_NAME]: 'fail', 'dependent one': 'skipped', 'dependent two': 'skipped', unrelated: 'pass' });
  assert.deepEqual(run.ran, [ROOT_CHECK_NAME, 'unrelated']);
  const skipped = run.results.find((result) => result.name === 'dependent one');
  assert.equal(skipped?.detail, `skipped: ${ROOT_CHECK_NAME} failed, extensionPopup unmatched`);
});

test('a popup that does not attach skips only the listed dependents', async () => {
  const run = await runAll(new PopupGaveUp('unattached'));
  assert.deepEqual(outcomes(run), { [ROOT_CHECK_NAME]: 'fail', 'dependent one': 'skipped', 'dependent two': 'skipped', unrelated: 'pass' });
  assert.deepEqual(run.ran, [ROOT_CHECK_NAME, 'unrelated']);
  assert.match(run.results.find((result) => result.name === 'dependent two')?.detail ?? '', /unattached/);
});

test('an unrecognised cause of the root check skips nothing', async () => {
  const causes = [new Error('timed out after 3000 ms'), new Error('the lab browser exited (code null, signal SIGSEGV)'), new PopupGaveUp('none')];
  for (const cause of causes) {
    const run = await runAll(cause);
    assert.deepEqual(outcomes(run), { [ROOT_CHECK_NAME]: 'fail', 'dependent one': 'pass', 'dependent two': 'pass', unrelated: 'pass' });
    assert.equal(run.ran.length, 4);
  }
});

test('the root check passes and runs first, and the others run', async () => {
  const run = await runAll(undefined);
  assert.deepEqual(outcomes(run), { [ROOT_CHECK_NAME]: 'pass', 'dependent one': 'pass', 'dependent two': 'pass', unrelated: 'pass' });
  assert.equal(run.results[0]?.name, ROOT_CHECK_NAME);
});

test('the root check keeps the tab Vivaldi started with and every other scenario resets it', async () => {
  const ran: string[] = [];
  const { root, others } = scenarioChecks([scenario(ROOT_CHECK_NAME, ran), scenario('unrelated', ran)], []);
  const reset = async (): Promise<void> => void ran.push('reset');
  for (const check of [...root, ...others]) {
    await check.run({ driver: { reset } } as unknown as Session);
  }
  assert.deepEqual(ran, [ROOT_CHECK_NAME, 'reset', 'unrelated']);
});

test('every dependent name is a scenario', async () => {
  const names = (await ScenarioCatalog.load(SCENARIOS)).map(({ name }) => name);
  assert.equal(new Set(EXTENSION_POPUP_DEPENDENTS).size, 12);
  assert.deepEqual(EXTENSION_POPUP_DEPENDENTS.filter((name) => !names.includes(name)), []);
  assert.ok(names.includes(ROOT_CHECK_NAME));
  assert.ok(!EXTENSION_POPUP_DEPENDENTS.includes(ROOT_CHECK_NAME));
});

test('a scenario that cannot run on this machine is not checked', async () => {
  const session = { driver: { reset: (): Promise<void> => Promise.resolve() } } as unknown as Session;
  const scenario: Scenario = { name: 'drag', spec: '087', run: () => Promise.reject(new NotCheckedHere('needs a pointer')) };
  assert.deepEqual(await new ScenarioCheck(scenario).run(session), [{ name: 'drag', outcome: 'not checked', detail: 'needs a pointer' }]);
});
