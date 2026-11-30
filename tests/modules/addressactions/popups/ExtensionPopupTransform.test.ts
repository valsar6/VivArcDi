import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionPopupTransform } from '../../../../src/modules/addressactions/popups/ExtensionPopupTransform.js';

const SIZE = { width: 300, height: 200 };
const ANCHOR = { left: 1100, top: 40, right: 1130, bottom: 70 };

class FakeStyle {
  public readonly properties = new Map<string, string>();
  public readonly writes: string[] = [];

  public getPropertyValue(name: string): string {
    return this.properties.get(name) ?? '';
  }

  public setProperty(name: string, value: string): void {
    this.writes.push(name);
    this.properties.set(name, value);
  }

  public removeProperty(name: string): string {
    this.writes.push(name);
    const old = this.getPropertyValue(name);
    this.properties.delete(name);
    return old;
  }
}

class FakeNode {
  public readonly style = new FakeStyle();
  public isConnected = true;
  public left: number;
  public top: number;

  constructor(left: number, top: number, found?: string) {
    this.left = left;
    this.top = top;
    if (found !== undefined) this.style.properties.set('translate', found);
  }

  public offset(): { x: number; y: number } {
    const [x = '0', y = '0'] = this.style.getPropertyValue('translate').split(' ');
    return { x: parseFloat(x) || 0, y: parseFloat(y) || 0 };
  }

  public getBoundingClientRect(): DOMRect {
    const { x, y } = this.offset();
    const left = this.left + x;
    const top = this.top + y;
    return { left, top, right: left + SIZE.width, bottom: top + SIZE.height, ...SIZE } as DOMRect;
  }
}

const transformOf = (node: FakeNode | null, window = { width: 1440, height: 800 }): ExtensionPopupTransform =>
  new ExtensionPopupTransform({ node: node as unknown as HTMLElement | null, anchor: () => ANCHOR, window: () => window });

test('extension popup transform places by translate and never writes left top or anchor position', () => {
  const node = new FakeNode(1134, 10);
  transformOf(node).place();
  assert.deepEqual([...new Set(node.style.writes)], ['translate']);
  assert.equal(node.style.getPropertyValue('left'), '');
  assert.equal(node.style.getPropertyValue('--anchorPosition'), '');
  assert.equal(node.getBoundingClientRect().left, 1100);
  assert.equal(node.getBoundingClientRect().top, 74);
});

test('extension popup transform places again after a Vivaldi rewrite within 1 px', () => {
  const node = new FakeNode(1134, 10);
  const anchor = { left: 900, top: 40, right: 930, bottom: 70 };
  let window = { width: 1440, height: 800 };
  const transform = new ExtensionPopupTransform({
    node: node as unknown as HTMLElement,
    anchor: (): typeof anchor => anchor,
    window: (): typeof window => window,
  });
  transform.place();
  assert.ok(Math.abs(node.getBoundingClientRect().left - 900) <= 1);
  node.left = 934;
  window = { width: 1240, height: 800 };
  transform.place();
  assert.ok(Math.abs(node.getBoundingClientRect().left - 900) <= 1);
  node.left = 1134;
  window = { width: 1440, height: 800 };
  transform.place();
  assert.ok(Math.abs(node.getBoundingClientRect().left - 900) <= 1);
});

test('extension popup transform clamps inside the window', () => {
  const node = new FakeNode(1134, 10);
  transformOf(node, { width: 1200, height: 800 }).place();
  const rect = node.getBoundingClientRect();
  assert.equal(rect.right, 1200 - 8);
  const tall = new FakeNode(10, 10);
  transformOf(tall, { width: 1440, height: 150 }).place();
  assert.equal(tall.getBoundingClientRect().top, 8);
});

test('extension popup transform release leaves the node style as found', () => {
  const plain = new FakeNode(1134, 10);
  const first = transformOf(plain);
  first.place();
  first.release();
  assert.equal(plain.style.properties.has('translate'), false);
  const kept = new FakeNode(1134, 10, '5px 6px');
  const second = transformOf(kept);
  second.place();
  second.release();
  assert.equal(kept.style.getPropertyValue('translate'), '5px 6px');
});

test('extension popup transform second open leaves nothing from the first', () => {
  const node = new FakeNode(1134, 10);
  const first = transformOf(node);
  first.place();
  first.release();
  const second = transformOf(node);
  assert.equal(node.style.properties.has('translate'), false);
  second.place();
  assert.equal(node.getBoundingClientRect().left, 1100);
  first.place();
  assert.equal(node.getBoundingClientRect().left, 1100);
});

test('extension popup transform without a node does nothing and throws nothing', () => {
  const none = transformOf(null);
  assert.doesNotThrow(() => {
    none.place();
    none.place();
    none.release();
  });
  const gone = new FakeNode(1134, 10);
  const transform = transformOf(gone);
  gone.isConnected = false;
  assert.doesNotThrow(() => {
    transform.place();
    transform.place();
  });
  assert.deepEqual(gone.style.writes, []);
});

test('extension popup transform releases a detached node and reopens clean', () => {
  const node = new FakeNode(1134, 10);
  const first = transformOf(node);
  first.place();
  assert.equal(node.style.properties.has('translate'), true);
  node.isConnected = false;
  first.release();
  assert.equal(node.style.properties.has('translate'), false);
  node.isConnected = true;
  const second = transformOf(node);
  assert.equal(node.style.properties.has('translate'), false);
  second.place();
  assert.equal(node.getBoundingClientRect().left, 1100);
  second.release();
  assert.equal(node.style.properties.has('translate'), false);
});
