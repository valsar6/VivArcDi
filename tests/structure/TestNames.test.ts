import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TestNames } from './support/TestNames.js';

test('the test names of a TypeScript file are the first quoted argument', () => {
  const text = "test('first name', () => {});\n  it(\"second 'quoted' name\", async () => {});\ndescribe(`third name`, () => {});\n";
  assert.deepEqual(TestNames.fromTypeScript(text), ['first name', "second 'quoted' name", 'third name']);
});

test('an escaped quote belongs to the test name', () => {
  assert.deepEqual(TestNames.fromTypeScript("test('keeps today\\'s tabs', () => {});"), ["keeps today's tabs"]);
});

test('a test name built from a template is not read', () => {
  assert.deepEqual(TestNames.fromTypeScript('test(`row ${n}`, () => {});'), []);
});

test('a call that is not a test does not give a name', () => {
  assert.deepEqual(TestNames.fromTypeScript("latest('not a name');\nprotest('nor this');"), []);
});

test('a skipped or only test still gives its name', () => {
  assert.deepEqual(TestNames.fromTypeScript("test.skip('later', () => {});"), ['later']);
});

test('the test names of a Python file are its test functions', () => {
  const text = 'class A:\n    def test_one_thing(self):\n        pass\n    def helper(self):\n        pass\ndef test_two():\n    pass\n';
  assert.deepEqual(TestNames.fromPython(text), ['test_one_thing', 'test_two']);
});
