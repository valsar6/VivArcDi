import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { COPIED_TEXT, FAILED_TEXT } from '../../../src/modules/copyurl/CopyUrl.js';
import { SilentSink } from '../../loader/fakes.js';
import { loadSource } from './fakes.js';
import type { AddressActionShape, CopyLinkSource, ToastSink, UrlSource } from './fakes.js';

const URL = 'https://active.example/page';
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

class FakeCopier implements UrlSource {
  public calls = 0;
  public failure: Error | null = null;

  public async copyActive(): Promise<string> {
    this.calls += 1;
    if (this.failure !== null) {
      throw this.failure;
    }
    return URL;
  }
}

class FakeToast implements ToastSink {
  public shown: string[] = [];

  public show(text: string): void {
    this.shown.push(text);
  }
}

interface Built {
  action: AddressActionShape;
  copier: FakeCopier;
  toast: FakeToast;
  sink: SilentSink;
}

async function built(): Promise<Built> {
  const { CopyLinkAction } = await loadSource<CopyLinkSource>('modules/addressactions/CopyLinkAction');
  const copier = new FakeCopier();
  const toast = new FakeToast();
  const sink = new SilentSink();
  const action = new CopyLinkAction(copier, toast, new Logger('test', sink));
  return { action, copier, toast, sink };
}

test('copy button copies the active address and confirms', async () => {
  const { action, copier, toast, sink } = await built();
  assert.equal(action.id, 'copyLink');
  assert.equal(action.label, 'Copy link');
  assert.equal(action.needsAddress, true);
  await action.run();
  await settle();
  assert.equal(copier.calls, 1);
  assert.deepEqual(toast.shown, [COPIED_TEXT]);
  assert.deepEqual(sink.lines.filter(([level]) => level === 'error'), []);
});

test('copy button reports a failure', async () => {
  const { action, copier, toast, sink } = await built();
  const failure = new Error('Document is not focused');
  copier.failure = failure;
  await action.run();
  await settle();
  assert.deepEqual(toast.shown, [FAILED_TEXT]);
  const errors = sink.lines.filter(([level]) => level === 'error');
  assert.equal(errors.length, 1);
  assert.deepEqual(errors[0]?.slice(2), ['Could not copy the address of the active tab', failure]);
});
