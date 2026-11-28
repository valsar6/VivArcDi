import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ListComposer } from '../../../src/modules/toolbarwaves/ListComposer.js';
import { LAYOUT_BUTTONS } from '../../../src/modules/toolbarwaves/ToolbarButtons.js';
import { ADDRESS_FIELD, BREAKING, RIPPLE, SWELL, USER_LISTS } from './fakes.js';

const composer = (): ListComposer => new ListComposer(new Set(LAYOUT_BUTTONS));

test('keeps the buttons the wave does not manage', () => {
  assert.deepEqual(composer().compose(RIPPLE, USER_LISTS), {
    before: [...RIPPLE.before, 'Extensions', ADDRESS_FIELD],
    after: ['UpdateButton'],
  });
  assert.deepEqual(composer().compose(SWELL, USER_LISTS), {
    before: [...SWELL.before, 'Extensions', ADDRESS_FIELD],
    after: [...SWELL.after, 'UpdateButton'],
  });
  assert.deepEqual(composer().compose(BREAKING, USER_LISTS), {
    before: [...BREAKING.before, 'Extensions', ADDRESS_FIELD],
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
  assert.deepEqual(composer().compose(SWELL, inAfter).after, [...SWELL.after, ADDRESS_FIELD]);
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
