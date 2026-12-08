import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SiteControlsAction } from '../../../src/modules/addressactions/SiteControlsAction.js';
import { AddressElement } from './fakes.js';

class RecordingWindow {
  public anchors: HTMLElement[] = [];
  public keyboard: Array<boolean | undefined> = [];

  public toggle(anchor: HTMLElement, byKeyboard?: boolean): void {
    this.anchors.push(anchor);
    this.keyboard.push(byKeyboard);
  }
}

test('site controls opens its window and sends the native button nothing', () => {
  const native = new AddressElement('button');
  const popup = new RecordingWindow();
  const action = new SiteControlsAction(() => native as unknown as HTMLElement, popup);
  assert.equal(action.id, 'siteControls');
  assert.equal(action.label, 'Site controls');
  assert.equal(action.needsAddress, true);
  action.run(new AddressElement('button') as unknown as HTMLElement);
  assert.equal(popup.anchors.length, 1);
  assert.deepEqual(native.received, []);
  const gone = new SiteControlsAction(() => null, popup);
  gone.run(new AddressElement('button') as unknown as HTMLElement);
  assert.equal(popup.anchors.length, 1);
});

test('address actions open their popup window with the button as anchor', () => {
  const native = new AddressElement('button');
  const popup = new RecordingWindow();
  const anchor = new AddressElement('button') as unknown as HTMLElement;
  new SiteControlsAction(() => native as unknown as HTMLElement, popup).run(anchor);
  assert.deepEqual(popup.anchors, [anchor]);
  assert.deepEqual(native.received, []);
});

test('site controls tells its window how the button was activated', () => {
  const native = new AddressElement('button');
  const popup = new RecordingWindow();
  const action = new SiteControlsAction(() => native as unknown as HTMLElement, popup);
  const anchor = new AddressElement('button') as unknown as HTMLElement;
  action.run(anchor, true);
  action.run(anchor, false);
  assert.deepEqual(popup.keyboard, [true, false]);
});
