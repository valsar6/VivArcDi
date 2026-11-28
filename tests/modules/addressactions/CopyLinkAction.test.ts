import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { COPIED_TEXT, FAILED_TEXT } from '../../../src/modules/copyurl/CopyUrl.js';
import { SilentSink } from '../../loader/fakes.js';
import { CopyLinkAction } from '../../../src/modules/addressactions/CopyLinkAction.js';

const URL = 'https://active.example/page';
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

class FakeCopier {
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

class FakeToast {
  public shown: string[] = [];

  public show(text: string): void {
    this.shown.push(text);
  }
}

interface Built {
  action: CopyLinkAction;
  copier: FakeCopier;
  toast: FakeToast;
  sink: SilentSink;
}

function built(): Built {
  const copier = new FakeCopier();
  const toast = new FakeToast();
  const sink = new SilentSink();
  const action = new CopyLinkAction(copier, toast, new Logger('test', sink));
  return { action, copier, toast, sink };
}

test('copy button copies the active address and confirms', async () => {
  const { action, copier, toast, sink } = built();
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
  const { action, copier, toast, sink } = built();
  const failure = new Error('Document is not focused');
  copier.failure = failure;
  await action.run();
  await settle();
  assert.deepEqual(toast.shown, [FAILED_TEXT]);
  const errors = sink.lines.filter(([level]) => level === 'error');
  assert.equal(errors.length, 1);
  assert.deepEqual(errors[0]?.slice(2), ['Could not copy the address of the active tab', failure]);
});
