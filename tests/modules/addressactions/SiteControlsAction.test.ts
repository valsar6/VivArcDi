import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressElement, PointerFakes, SEQUENCE, loadSource } from './fakes.js';
import type { SiteControlsSource } from './fakes.js';

const pointers = new PointerFakes();

beforeEach(() => pointers.install());

afterEach(() => pointers.restore());

test('site controls forwards the click to the native button', async () => {
  const { SiteControlsAction } = await loadSource<SiteControlsSource>('modules/addressactions/SiteControlsAction');
  const native = new AddressElement('button');
  const action = new SiteControlsAction(() => native as unknown as HTMLElement);
  assert.equal(action.id, 'siteControls');
  assert.equal(action.label, 'Site controls');
  assert.equal(action.needsAddress, true);
  await action.run();
  assert.deepEqual(native.received, SEQUENCE);
});
