export interface ScenarioSource {
  file: string;
  name: string;
  spec: string;
  text: string;
}

const SIBLING_IMPORT = /(?:from|import)\s+'\.\/([\w.-]+)\.js'/g;
const SPEC_FOLDER = /^specs\/(\d{3})-[^/]+\//;
const SCENARIO_FOLDER = 'tests/live/scenarios/';
const SCENARIO_SUFFIX = '.live.ts';
const SOURCE_SUFFIX = '.ts';

export class ScenarioImports {
  /**
   * @param text The source of a scenario or a helper of `tests/live/scenarios/`.
   * @returns The sibling files it imports statically, as `<name>.ts`, multi-line and side-effect imports
   * included; imports of other folders are left out.
   */
  public static of(text: string): string[] {
    return [...text.matchAll(SIBLING_IMPORT)].map(([, name]) => `${name ?? ''}${SOURCE_SUFFIX}`);
  }
}

export class TouchedSpecs {
  /**
   * The specs whose live scenarios a pull request touches (spec 106, FR-9).
   *
   * @param changed The paths the pull request changes.
   * @param scenarios The `.live.ts` files of the pull request head, with their name, spec and text.
   * @param helpers The text of each other `.ts` file of `tests/live/scenarios/`, by file name.
   * @returns The spec numbers of changed spec folders, changed scenarios and scenarios that reach a changed
   * helper, sorted and without duplicates.
   */
  public static of(changed: readonly string[], scenarios: readonly ScenarioSource[], helpers: ReadonlyMap<string, string>): string[] {
    const files = changed.filter((path) => path.startsWith(SCENARIO_FOLDER)).map((path) => path.slice(SCENARIO_FOLDER.length));
    const reached = TouchedSpecs.#reaching(files.filter((file) => !file.endsWith(SCENARIO_SUFFIX)), helpers);
    const specs = [
      ...changed.flatMap((path) => SPEC_FOLDER.exec(path)?.[1] ?? []),
      ...scenarios.filter((source) => files.includes(source.file)).map((source) => source.spec),
      ...scenarios.filter((source) => ScenarioImports.of(source.text).some((name) => reached.has(name))).map((source) => source.spec),
    ];
    return [...new Set(specs)].sort();
  }

  static #reaching(changedHelpers: readonly string[], helpers: ReadonlyMap<string, string>): Set<string> {
    const reached = new Set(changedHelpers);
    const queue = [...changedHelpers];
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      for (const [helper, text] of helpers) {
        if (!reached.has(helper) && ScenarioImports.of(text).includes(name)) {
          reached.add(helper);
          queue.push(helper);
        }
      }
    }
    return reached;
  }
}
