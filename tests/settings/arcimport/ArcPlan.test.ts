import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkspaceRoots } from '../../../src/modules/folders/tree/WorkspaceRoots.js';
import { ArcPlan, OPEN_TABS_FOLDER } from '../../../src/settings/arcimport/ArcPlan.js';
import type { ArcChoices } from '../../../src/settings/arcimport/ArcPlan.js';
import { ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import { EXAMPLE, OPTIONS, holder, sidebarFile, space } from './fakes.js';

const sidebar = ArcSidebarReader.read(EXAMPLE);
const choices = (over: Partial<ArcChoices> = {}): ArcChoices => ({ favorites: true, spaces: new Set([0, 1]), openTabs: false, ...over });
const titlesOf = (plan: ReturnType<typeof ArcPlan.of>, workspace: string | null): string[] => (plan.targets.find((target) => target.workspace === workspace)?.nodes ?? []).map(({ title }) => title);

test('leaves the open tabs out unless asked', () => {
  assert.deepEqual(titlesOf(ArcPlan.of(sidebar, choices(), OPTIONS), 'Home'), ['Page news', 'Trips']);
  const asked = ArcPlan.of(sidebar, choices({ openTabs: true }), OPTIONS);
  assert.deepEqual(titlesOf(asked, 'Home'), ['Page news', 'Trips', OPEN_TABS_FOLDER]);
  assert.deepEqual(titlesOf(asked, 'Work'), ['Code + Docs']);
});

test('joins the Favorites of every profile without duplicates', () => {
  const plan = ArcPlan.of(sidebar, choices(), OPTIONS);
  assert.deepEqual(plan.targets[0]?.path, ['Favorites']);
  assert.deepEqual(titlesOf(plan, null), ['Mail', 'Calendar', 'Music']);
  assert.equal(ArcPlan.of(sidebar, choices({ favorites: false }), OPTIONS).targets[0]?.workspace, 'Home');
});

test('keeps two spaces with the same name apart', () => {
  const items = [holder('p'), holder('o')];
  const read = ArcSidebarReader.read(sidebarFile(items, ['Home', 'Home', 'Home (2)', '', ' Home '].map((title) => space(title, 'p', 'o'))));
  const names = ['Home', 'Home (3)', 'Home (2)', 'Space', 'Home (4)'];
  assert.deepEqual(ArcPlan.preview(read).spaces.map(({ name }) => name), names);
  assert.deepEqual(ArcPlan.of(read, choices({ spaces: new Set([1]) }), OPTIONS).targets.map(({ workspace, path }) => [workspace, path]), [['Home (3)', ['VivArcDi', 'Home (3)']]]);
});

test('counts and leaves out addresses that are not web pages', () => {
  assert.equal(ArcPlan.of(sidebar, choices(), OPTIONS).notWebPages, 1);
  assert.equal(ArcPlan.of(sidebar, choices({ openTabs: true }), OPTIONS).notWebPages, 2);
  assert.equal(ArcPlan.of(sidebar, choices({ spaces: new Set([0]) }), OPTIONS).notWebPages, 0);
});

test('follows the roots of the workspaces and counts the folders the sidebar does not show', () => {
  const roots = new WorkspaceRoots({ root: '', workspaces: { Home: 'Mine/House', Work: '' }, workspacesBase: 'VivArcDi' });
  const plan = ArcPlan.of(sidebar, choices({ favorites: false }), { ...OPTIONS, roots, maxDepth: 1 });
  assert.deepEqual(plan.targets.map(({ path }) => path), [['Mine', 'House'], ['VivArcDi', 'Work']]);
  assert.equal(plan.foldersTooDeep, 1);
});
