import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { CompactWaveMark } from '../../../src/modules/toolbarwaves/CompactWaveMark.js';
import { immediateFrames } from '../folders/fakes.js';

const COMPACT = 'data-vivarcdi-wave-compact';
const FOOTER = ':is([data-vivarcdi-archive-footer], [data-vivarcdi-library-footer])';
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

test('marks the body while the footer, the workspace button and the New Tab button are all there', () => {
  const page = new Page();
  const mark = markOf(page);
  mark.start();
  assert.equal(page.body.hasAttribute(COMPACT), true);
  mark.stop();
});

test('removes the compact mark when a part leaves and on stop', () => {
  for (const part of [FOOTER, '.workspace', '.newtab']) {
    const page = new Page();
    const mark = markOf(page);
    mark.start();
    page.present.delete(part);
    page.change();
    assert.equal(page.body.hasAttribute(COMPACT), false, part);
    page.present.add(part);
    page.change();
    assert.equal(page.body.hasAttribute(COMPACT), true, part);
    mark.stop();
    assert.equal(page.body.hasAttribute(COMPACT), false, part);
    assert.equal(page.watchers.length, 0, part);
  }
});
