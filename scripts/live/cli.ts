import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { ModuleOptions } from '../../src/core/boot/types.js';
import { createDefaultRegistry } from '../../src/modules/index.js';
import { CdpConnection } from './cdp/CdpConnection.js';
import { WindowTarget } from './cdp/WindowTarget.js';
import { BootCheck } from './checks/BootCheck.js';
import { SelectorCheck } from './checks/SelectorCheck.js';
import type { StateMap } from './checks/SelectorStates.js';
import { Cleanup } from './Cleanup.js';
import { ExtensionPinner } from './ExtensionPinner.js';
import { LabVivaldi } from './LabVivaldi.js';
import type { LabBuild } from './LabVivaldi.js';
import { LabWindow } from './LabWindow.js';
import { LiveOptions } from './LiveOptions.js';
import type { Options } from './LiveOptions.js';
import { LiveRun } from './LiveRun.js';
import { PayloadServer } from './PayloadServer.js';
import type { LiveRunParts, RunningVivaldi } from './LiveRun.js';
import { ProbeRunner } from './probe/ProbeRunner.js';
import { ProfileDirectory } from './ProfileDirectory.js';
import { ProfileProcesses } from './ProfileProcesses.js';
import { EXTENSION_POPUP_DEPENDENTS } from '../../tests/live/EXTENSION_POPUP_DEPENDENTS.js';
import { Report } from './Report.js';
import { stagedUpdate } from './StagedUpdate.js';
import type { Check } from './Session.js';
import { ScenarioCatalog } from './scenarios/ScenarioCatalog.js';
import type { Scenario } from './scenarios/ScenarioCatalog.js';
import { scenarioChecks } from './scenarios/ScenarioChecks.js';
import { FIRST_LAUNCH_TIMEOUT_MS, spawnVivaldi, VivaldiProcess } from './VivaldiProcess.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LIVE_TESTS = join(ROOT, 'tests', 'live');
const VIVALDI_LOG = join(ROOT, 'build', 'live', 'vivaldi.log');

interface DistConfig {
  modules: Record<string, ModuleOptions>;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

const COMMAND_TIMEOUT_MS = 20_000;
const run = promisify(execFile);

async function runCommand(command: string, args: string[]): Promise<string> {
  const { stdout } = await run(command, args, { encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS, windowsHide: true });
  return stdout;
}

async function launch(executable: string, profile: string, opts: Options): Promise<RunningVivaldi> {
  const processes = new ProfileProcesses(profile, process.platform, runCommand);
  if (opts.noSandbox) {
    return VivaldiProcess.start(executable, profile, spawnVivaldi(VIVALDI_LOG), { flags: LiveOptions.launchFlags(opts, true), timeoutMs: FIRST_LAUNCH_TIMEOUT_MS, processes });
  }
  try {
    return await VivaldiProcess.start(executable, profile, spawnVivaldi(VIVALDI_LOG), { flags: LiveOptions.launchFlags(opts, false), timeoutMs: FIRST_LAUNCH_TIMEOUT_MS, processes });
  } catch (error) {
    if (process.platform !== 'linux') {
      throw error;
    }
    console.warn('Vivaldi did not start with its sandbox; retrying the lab copy with --no-sandbox');
    return VivaldiProcess.start(executable, profile, spawnVivaldi(VIVALDI_LOG), { flags: LiveOptions.launchFlags(opts, true), processes });
  }
}

function modulesOfNormalWindow(): string[] {
  const config = readJson<DistConfig>(join(ROOT, 'dist', 'config.json'));
  return createDefaultRegistry().createEnabled(config.modules, false).modules.map(({ id }) => id);
}

function parts(opts: Options, scenarios: Scenario[]): LiveRunParts {
  const { version } = readJson<{ version: string }>(join(ROOT, 'package.json'));
  const lab = new LabVivaldi(join(ROOT, 'scripts', 'live', 'lab.py'));
  const report = new Report(join(ROOT, 'build', 'live'));
  const pinner = new ExtensionPinner(ExtensionPinner.namesOf(opts.extensions), undefined, undefined, (text) => report.addNote(text));
  const staged = process.platform === 'win32' ? { stagedUpdate: (build: LabBuild): Promise<string[]> => stagedUpdate(dirname(build.executable), build.vivaldiVersion, readdir) } : {};
  return {
    ...staged,
    prepareLab: () => lab.prepare(opts.lab),
    deployPayload: (build) =>
      lab.deploy(opts.lab.channel, build, { dist: join(ROOT, 'dist'), payloadVersion: version }),
    servePayload: (vivaldiVersion) =>
      PayloadServer.start(join(ROOT, 'dist'), { vivarcdiVersion: version, vivaldiVersion, payloadFingerprint: 'live' }),
    createProfile: () => ProfileDirectory.temporary(join(LIVE_TESTS, 'profile', 'Preferences.json')),
    launch: (executable, profile) => launch(executable, profile, opts),
    profileProcesses: (profile) => new ProfileProcesses(profile, process.platform, runCommand),
    attach: async (endpoint) => CdpConnection.connect(await WindowTarget.find(endpoint)),
    catalog: (version) => SelectorCheck.catalogFor(join(ROOT, 'src', 'selectors'), version),
    labWindow: (driver) => new LabWindow(driver),
    pinExtensions: (driver) => pinner.pin(driver),
    checks: (catalog): Check[] => {
      const { root, others } = scenarioChecks(scenarios, EXTENSION_POPUP_DEPENDENTS);
      return [
        ...root,
        new BootCheck(modulesOfNormalWindow()),
        new SelectorCheck(catalog.selectors, readJson<StateMap>(join(LIVE_TESTS, 'selector-states.json'))),
        ...others,
      ];
    },
    report,
    payloadVersion: version,
    browserLog: VIVALDI_LOG,
  };
}

async function main(argv: string[]): Promise<number> {
  const opts = LiveOptions.parse(argv);
  const scenarios = ScenarioCatalog.select(await ScenarioCatalog.load(join(LIVE_TESTS, 'scenarios')), opts.only);
  const cleanup = new Cleanup();
  cleanup.onSignals(process);
  const run = new LiveRun(parts(opts, scenarios), cleanup);
  if (opts.probe !== undefined) {
    const source = await readFile(opts.probe, 'utf8');
    const result = await run.with((session) => new ProbeRunner(session.driver).run(source));
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }
  const code = await run.run();
  console.log(`Report: ${join('build', 'live', 'report.md')}`);
  return code;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
