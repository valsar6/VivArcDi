import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TYPESCRIPT_TEST = /(?<![\w.$])(?:test|it|describe)(?:\.\w+)?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
const PYTHON_TEST = /^\s*def (test_\w+)\(/gm;
const TEMPLATE_HOLE = '${';

export class TestNames {
  /**
   * Reads the literal test names of the test files under a folder.
   *
   * @param root The `tests` folder.
   * @returns The names of `*.test.ts` files and the test functions of `*.py` files.
   */
  public static read(root: string): Set<string> {
    const names = new Set<string>();
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      const found = TestNames.fromFile(root, file);
      found.forEach((name) => names.add(name));
    }
    return names;
  }

  /**
   * @param text The text of a `*.test.ts` file.
   * @returns The first quoted argument of each `test(`, `it(` and `describe(` call; template names with `${` are skipped.
   */
  public static fromTypeScript(text: string): string[] {
    return [...text.matchAll(TYPESCRIPT_TEST)]
      .map(([, , name]) => (name ?? '').replace(/\\(.)/g, '$1'))
      .filter((name) => !name.includes(TEMPLATE_HOLE));
  }

  /**
   * @param text The text of a Python test file.
   * @returns The names of its `def test_...(` functions.
   */
  public static fromPython(text: string): string[] {
    return [...text.matchAll(PYTHON_TEST)].map(([, name]) => name ?? '');
  }

  private static fromFile(root: string, file: string): string[] {
    if (file.endsWith('.test.ts')) {
      return TestNames.fromTypeScript(readFileSync(join(root, file), 'utf8'));
    }
    return file.endsWith('.py') ? TestNames.fromPython(readFileSync(join(root, file), 'utf8')) : [];
  }
}
