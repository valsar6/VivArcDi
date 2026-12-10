import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { CompactWaveMark, WAVE_COMPACT_ATTRIBUTE } from '../../../src/modules/toolbarwaves/CompactWaveMark.js';
import { immediateFrames } from '../folders/fakes.js';

const FOOTER = ':is([data-vivarcdi-archive-footer], [data-vivarcdi-library-footer])';
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const SELECTORS = new SelectorCatalog({ browser: '#browser', workspaceButton: '.workspace', newTabButton: '.newtab' }, 'test');

class Body {
  public attributes = new Set<string>();

  public hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }

  public toggleAttribute(name: string, force: boolean): void {
    if (force) {
      this.attributes.add(name);
    } else {
      this.attributes.delete(name);
    }
  }
}

class Page {
  public body = new Body();
  public present = new Set<string>(['#browser', FOOTER, '.workspace', '.newtab']);
  public watchers: Array<() => void> = [];

  public querySelector(selector: string): object | null {
    return this.present.has(selector) ? {} : null;
  }

  public change(): void {
    this.watchers.forEach((watcher) => watcher());
  }
}

function markOf(page: Page): CompactWaveMark {
  return new CompactWaveMark({
    document: page as unknown as Document,
    selectors: SELECTORS,
    watch: (_target, onChange) => {
      page.watchers.push(onChange);
      return (): void => void page.watchers.splice(0);
    },
    timing: immediateFrames,
  });
}

test('marks the body while the footer, the workspace button and the New Tab button are all there', async () => {
  const page = new Page();
  const mark = markOf(page);
  mark.start();
  await settle();
  assert.equal(page.body.hasAttribute(WAVE_COMPACT_ATTRIBUTE), true);
  mark.stop();
});

test('removes the compact mark when a part leaves and on stop', async () => {
  for (const part of [FOOTER, '.workspace', '.newtab']) {
    const page = new Page();
    const mark = markOf(page);
    mark.start();
    await settle();
    page.present.delete(part);
    page.change();
    await settle();
    assert.equal(page.body.hasAttribute(WAVE_COMPACT_ATTRIBUTE), false, part);
    page.present.add(part);
    page.change();
    await settle();
    assert.equal(page.body.hasAttribute(WAVE_COMPACT_ATTRIBUTE), true, part);
    mark.stop();
    assert.equal(page.body.hasAttribute(WAVE_COMPACT_ATTRIBUTE), false, part);
    assert.equal(page.watchers.length, 0, part);
  }
});
