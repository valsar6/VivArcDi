import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ListComposer } from '../../../src/modules/toolbarwaves/ListComposer.js';
import { LAYOUT_BUTTONS } from '../../../src/modules/toolbarwaves/ToolbarButtons.js';
import { ADDRESS_FIELD, BREAKING, NAVIGATION, RIPPLE, SWELL, USER_LISTS, USER_WITHOUT_ADDRESS } from './fakes.js';

const composer = (): ListComposer => new ListComposer(new Set(LAYOUT_BUTTONS));

test('keeps the buttons the wave does not manage', () => {
  assert.deepEqual(composer().compose(RIPPLE, USER_WITHOUT_ADDRESS), {
    before: [...RIPPLE.before, 'Extensions'],
    after: ['UpdateButton'],
  });
  assert.deepEqual(composer().compose(SWELL, USER_WITHOUT_ADDRESS), {
    before: [...SWELL.before, 'Extensions'],
    after: [...SWELL.after, 'UpdateButton'],
  });
  assert.deepEqual(composer().compose(BREAKING, USER_WITHOUT_ADDRESS), {
    before: [...BREAKING.before, 'Extensions'],
    after: [...BREAKING.after, 'UpdateButton'],
  });
  assert.deepEqual(composer().compose(RIPPLE, { before: ['A', 'WorkspaceButton', 'B'], after: ['C', 'NewTab', 'D', 'E'] }), {
    before: [...RIPPLE.before, 'A', 'B'],
    after: ['C', 'D', 'E'],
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
    assert.deepEqual(composer().compose(layout, USER_LISTS), {
      before: [...layout.before, 'Extensions', ...NAVIGATION, ADDRESS_FIELD],
      after: [...layout.after, 'UpdateButton'],
    });
  }
  const inAfter = { before: ['WorkspaceButton', 'Extensions'], after: ['NewTab', ADDRESS_FIELD, 'UpdateButton'] };
  assert.deepEqual(composer().compose(SWELL, inAfter), {
    before: [...SWELL.before, 'Extensions'],
    after: [...SWELL.after, ...NAVIGATION, ADDRESS_FIELD, 'UpdateButton'],
  });
});

test('does not duplicate the navigation buttons', () => {
  const partly = { before: ['Back', 'Extensions', ADDRESS_FIELD], after: ['UpdateButton'] };
  assert.deepEqual(composer().compose(RIPPLE, partly), {
    before: [...RIPPLE.before, 'Back', 'Extensions', 'Forward', 'Reload', ADDRESS_FIELD],
    after: ['UpdateButton'],
  });
  const all = { before: [...NAVIGATION, 'Extensions', ADDRESS_FIELD], after: ['UpdateButton'] };
  assert.deepEqual(composer().compose(SWELL, all), {
    before: [...SWELL.before, ...NAVIGATION, 'Extensions', ADDRESS_FIELD],
    after: [...SWELL.after, 'UpdateButton'],
  });
  const elsewhere = { before: [ADDRESS_FIELD], after: ['Reload', 'UpdateButton'] };
  const written = composer().compose(BREAKING, elsewhere);
  assert.deepEqual(written.before, [...BREAKING.before, 'Back', 'Forward', ADDRESS_FIELD]);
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
  }
  const keeps = { before: ['Reload', 'Extensions'], after: [] };
  assert.deepEqual(composer().compose(RIPPLE, keeps), { before: [...RIPPLE.before, 'Reload', 'Extensions'], after: [] });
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
