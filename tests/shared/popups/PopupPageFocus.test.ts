import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PopupPageFocus } from '../../../src/shared/popups/PopupPageFocus.js';
import { ManualTimers } from '../../modules/copyurl/fakes.js';

class FakeView {
  readonly listeners = new Set<() => void>();

  addEventListener(_type: string, listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: string, listener: () => void): void {
    this.listeners.delete(listener);
  }

  blur(): void {
    [...this.listeners].forEach((listener) => listener());
  }
}

function scene(tag: string): { document: Document; view: FakeView; element: { tagName: string }; timers: ManualTimers } {
  const view = new FakeView();
  const element = { tagName: tag };
  const document = { defaultView: view, activeElement: element } as unknown as Document;
  return { document, view, element, timers: new ManualTimers() };
}

function watch(tag: string, owned: boolean): { calls: number[]; stop: () => void; view: FakeView; timers: ManualTimers } {
  const { document, view, timers } = scene(tag);
  const calls: number[] = [];
  const focus = new PopupPageFocus(document, () => owned, () => calls.push(1), timers);
  return { calls, stop: focus.start(), view, timers };
}

test('page focus calls back once for a webview the popup does not own', () => {
  const { calls, view, timers } = watch('WEBVIEW', false);
  view.blur();
  view.blur();
  assert.equal(timers.pending.size, 1);
  timers.fire();
  assert.equal(calls.length, 1);
});

test('page focus stays silent for an owned webview and for other elements', () => {
  const owned = watch('WEBVIEW', true);
  owned.view.blur();
  owned.timers.fire();
  const other = watch('BUTTON', false);
  other.view.blur();
  other.timers.fire();
  assert.equal(owned.calls.length + other.calls.length, 0);
});

test('page focus stop removes the listener and drops the check waiting', () => {
  const { calls, stop, view, timers } = watch('WEBVIEW', false);
  view.blur();
  stop();
  assert.equal(timers.pending.size, 0);
  assert.equal(view.listeners.size, 0);
  timers.fire();
  assert.equal(calls.length, 0);
});
