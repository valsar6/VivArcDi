import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ListComposer } from '../../../src/modules/toolbarwaves/ListComposer.js';
import { LAYOUT_BUTTONS } from '../../../src/modules/toolbarwaves/ToolbarButtons.js';
import { ADDRESS_FIELD, BREAKING, NAVIGATION, RIPPLE, SWELL, USER_LISTS, USER_WITHOUT_ADDRESS } from './fakes.js';

const composer = (): ListComposer => new ListComposer(new Set(LAYOUT_BUTTONS));

const SPACER = 'FlexibleSpacer';
const withoutSpacers = (list: readonly string[]): string[] => list.filter((id) => id !== SPACER);

test('keeps the buttons the wave does not manage', () => {
  assert.deepEqual(composer().compose(RIPPLE, USER_WITHOUT_ADDRESS), {
    before: [...RIPPLE.before, 'ReadingList'],
    after: ['UpdateButton'],
  });
  assert.deepEqual(composer().compose(SWELL, USER_WITHOUT_ADDRESS), {
    before: [...SWELL.before, 'ReadingList'],
    after: [...SWELL.after, 'UpdateButton'],
  });
  assert.deepEqual(composer().compose(BREAKING, USER_WITHOUT_ADDRESS), {
    before: [...BREAKING.before, 'ReadingList'],
    after: [...BREAKING.after, 'UpdateButton'],
  });
  assert.deepEqual(composer().compose(RIPPLE, { before: ['A', 'WorkspaceButton', 'B'], after: ['C', 'NewTab', 'D', 'E'] }), {
    before: [...RIPPLE.before, 'A', 'B'],
    after: ['C', 'D', 'E'],
  });
});

test('drops the extensions button', () => {
  const inAfter = { before: ['WorkspaceButton', 'ReadingList'], after: ['NewTab', 'Extensions', 'UpdateButton'] };
  for (const layout of [RIPPLE, SWELL, BREAKING]) {
    for (const user of [USER_LISTS, USER_WITHOUT_ADDRESS, inAfter]) {
      const written = composer().compose(layout, user);
      assert.equal([...written.before, ...written.after].includes('Extensions'), false, JSON.stringify(written));
    }
  }
  assert.deepEqual(composer().compose(SWELL, inAfter), {
    before: [...SWELL.before, 'ReadingList'],
    after: [...SWELL.after, 'UpdateButton'],
  });
});

test('keeps the address field when it is in the user lists', () => {
  for (const layout of [RIPPLE, SWELL, BREAKING]) {
    const written = composer().compose(layout, USER_LISTS);
    assert.ok([...written.before, ...written.after].includes(ADDRESS_FIELD), JSON.stringify(written));
    assert.equal(composer().lacksAddressField(written, USER_LISTS), false);
  }
  const inAfter = { before: ['WorkspaceButton'], after: [ADDRESS_FIELD, 'NewTab'] };
  assert.equal(composer().compose(SWELL, inAfter).after.at(-1), ADDRESS_FIELD);
  assert.equal(composer().compose(SWELL, inAfter).before.includes(ADDRESS_FIELD), false);
});

test('adds back forward and reload before the address field', () => {
  for (const layout of [RIPPLE, SWELL, BREAKING]) {
    const written = composer().compose(layout, USER_LISTS);
    assert.deepEqual(written.before.slice(-NAVIGATION.length - 1), [...NAVIGATION, ADDRESS_FIELD]);
    assert.deepEqual(written.after, [...layout.after, 'UpdateButton']);
  }
  const inAfter = { before: ['WorkspaceButton', 'ReadingList'], after: ['NewTab', ADDRESS_FIELD, 'UpdateButton'] };
  const written = composer().compose(SWELL, inAfter);
  assert.deepEqual(written.before, [...SWELL.before, 'ReadingList']);
  assert.deepEqual(written.after.slice(-NAVIGATION.length - 2), [...NAVIGATION, ADDRESS_FIELD, 'UpdateButton']);
});

test('puts a flexible spacer before the navigation group', () => {
  for (const layout of [RIPPLE, SWELL, BREAKING]) {
    const written = composer().compose(layout, USER_LISTS);
    assert.deepEqual(written.before.slice(-NAVIGATION.length - 2), [SPACER, ...NAVIGATION, ADDRESS_FIELD]);
  }
  const alone = composer().compose(RIPPLE, { before: [ADDRESS_FIELD], after: [] });
  assert.deepEqual(alone.before, [...RIPPLE.before, SPACER, ...NAVIGATION, ADDRESS_FIELD]);
  const inAfter = composer().compose(SWELL, { before: [], after: ['ReadingList', ADDRESS_FIELD] });
  assert.deepEqual(inAfter.after, [...SWELL.after, 'ReadingList', SPACER, ...NAVIGATION, ADDRESS_FIELD]);
});

test('does not add a second spacer before the navigation group', () => {
  const layout = { before: ['WorkspaceButton', SPACER], after: [] };
  const written = composer().compose(layout, { before: [ADDRESS_FIELD], after: [] });
  assert.deepEqual(written.before, ['WorkspaceButton', SPACER, ...NAVIGATION, ADDRESS_FIELD]);
  const twice = composer().compose(layout, { before: ['ReadingList', ADDRESS_FIELD], after: [] });
  assert.deepEqual(twice.before, ['WorkspaceButton', SPACER, 'ReadingList', SPACER, ...NAVIGATION, ADDRESS_FIELD]);
});

test('does not duplicate the navigation buttons', () => {
  const partly = { before: ['Back', 'ReadingList', ADDRESS_FIELD], after: ['UpdateButton'] };
  const first = composer().compose(RIPPLE, partly);
  assert.deepEqual(withoutSpacers(first.before), withoutSpacers([...RIPPLE.before, 'Back', 'ReadingList', 'Forward', 'Reload', ADDRESS_FIELD]));
  assert.deepEqual(first.after, ['UpdateButton']);
  const all = { before: [...NAVIGATION, 'ReadingList', ADDRESS_FIELD], after: ['UpdateButton'] };
  assert.deepEqual(composer().compose(SWELL, all), {
    before: [...SWELL.before, ...NAVIGATION, 'ReadingList', ADDRESS_FIELD],
    after: [...SWELL.after, 'UpdateButton'],
  });
  const elsewhere = { before: [ADDRESS_FIELD], after: ['Reload', 'UpdateButton'] };
  const written = composer().compose(BREAKING, elsewhere);
  assert.deepEqual(withoutSpacers(written.before), withoutSpacers([...BREAKING.before, 'Back', 'Forward', ADDRESS_FIELD]));
  assert.deepEqual(written.after, [...BREAKING.after, 'Reload', 'UpdateButton']);
  for (const id of NAVIGATION) {
    assert.equal([...written.before, ...written.after].filter((name) => name === id).length, 1, id);
  }
});

test('adds nothing when the address bar is not in the tab bar', () => {
  for (const layout of [RIPPLE, SWELL, BREAKING]) {
    const written = composer().compose(layout, USER_WITHOUT_ADDRESS);
    for (const id of NAVIGATION) {
      assert.equal([...written.before, ...written.after].includes(id), false, id);
    }
    assert.deepEqual(written.before, [...layout.before, 'ReadingList']);
  }
  const keeps = { before: ['Reload', 'ReadingList'], after: [] };
  assert.deepEqual(composer().compose(RIPPLE, keeps), { before: [...RIPPLE.before, 'Reload', 'ReadingList'], after: [] });
});

test('says that a pair lacks the address field only when the user has it', () => {
  assert.equal(composer().lacksAddressField(RIPPLE, USER_LISTS), true);
  assert.equal(composer().lacksAddressField(RIPPLE, SWELL), false);
  assert.equal(composer().lacksAddressField(USER_LISTS, USER_LISTS), false);
});

test('keeps only the layout buttons of each list', () => {
  assert.deepEqual(composer().layoutOf(USER_LISTS), {
    before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'Spacer'],
    after: ['NewTab', 'FlexibleSpacer', 'FlexibleSpacer'],
  });
  assert.deepEqual(composer().layoutOf(RIPPLE), RIPPLE);
});

test('names the nine layout buttons of the spec', () => {
  assert.deepEqual([...LAYOUT_BUTTONS].sort(), [
    'Divider',
    'FlexibleSpacer',
    'NewTab',
    'PanelWidthSpacer',
    'Spacer',
    'SyncedTabs',
    'TabButton',
    'TabsTrash',
    'WorkspaceButton',
  ]);
});
