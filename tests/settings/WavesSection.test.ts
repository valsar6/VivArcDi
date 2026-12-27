import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SilentSink } from '../loader/fakes.js';
import { PAGE_ATTRIBUTE, ROW_ATTRIBUTE } from '../../src/settings/sections/PreviewDrawing.js';
import { STATUS_ATTRIBUTE, WavesSection } from '../../src/settings/sections/WavesSection.js';
import { CONFIRM_LOSS_TEXT, CONFIRM_TEXT } from '../../src/modules/settingspage/bridge/WavesProtocol.js';
import type { SettingsServices } from '../../src/settings/SettingsServices.js';
import type { PreviewShape, WaveInfo, WavesApi } from '../../src/modules/settingspage/bridge/WavesProtocol.js';

const row = (kind: 'row' | 'group' | 'spacer', width: 'full' | 'fit', items: number): { kind: 'row' | 'group' | 'spacer'; width: 'full' | 'fit'; items: number } => ({ kind, width, items });

const WAVES: WaveInfo[] = [
  { id: 'still-water', name: 'Still water', italianName: 'Acqua ferma', icon: '', keepsCopy: false, preview: { before: [row('row', 'full', 1)], after: [] } },
  { id: 'ripple', name: 'Ripple', italianName: 'Increspatura', icon: '', keepsCopy: true, preview: { before: [row('row', 'full', 1), row('group', 'fit', 3)], after: [] } },
  { id: 'swell', name: 'Swell', italianName: 'Flutto', icon: '', keepsCopy: true, preview: { before: [row('row', 'full', 1), row('group', 'fit', 2)], after: [row('group', 'fit', 4), row('row', 'full', 1)] } },
  { id: 'breaking-wave', name: 'Breaking wave', italianName: 'Cavallone', icon: '', keepsCopy: true, preview: { before: [row('row', 'full', 1)], after: [row('spacer', 'full', 1), row('row', 'full', 1)] } },
];

class FakeWaves implements WavesApi {
  public chosen: Array<[string, boolean]> = [];
  public confirmation = false;
  public waves = (): Promise<readonly WaveInfo[]> => Promise.resolve(WAVES);
  public current = (): Promise<string | null> => Promise.resolve('ripple');
  public asked: string[] = [];
  public needsConfirmation = (id: string): Promise<boolean> => (this.asked.push(id), Promise.resolve(this.confirmation));
  public choose = (id: string, choice: { confirmed: boolean }): Promise<void> => (this.chosen.push([id, choice.confirmed]), Promise.resolve());
  public onChange = (): (() => void) => (): void => undefined;
}

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

async function drawn(waves: WavesApi): Promise<DomNode> {
  const document = new DomDocument();
  const host = new DomNode('div', document);
  const services = { logger: new Logger('test', new SilentSink()) } as unknown as SettingsServices;
  new WavesSection(waves).render(asElement(host), services);
  await settle();
  return host;
}

const cardsOf = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.tagName === 'BUTTON' && node.hasAttribute('data-vivarcdi-card'));
const previewOf = (card: DomNode): DomNode => card.children.find((part) => part.hasAttribute('data-vivarcdi-card-preview')) as DomNode;
const layout = (shape: PreviewShape): string[] => [
  ...shape.before.map((entry) => entry.kind),
  'page',
  ...shape.after.map((entry) => entry.kind),
];

test('shows the four wave layouts as cards in order', async () => {
  const host = await drawn(new FakeWaves());
  const cards = cardsOf(host);
  assert.deepEqual(cards.map((card) => card.getAttribute('data-vivarcdi-card')), ['still-water', 'ripple', 'swell', 'breaking-wave']);
  assert.deepEqual(
    cards.map((card) => card.children.find((part) => part.hasAttribute('data-vivarcdi-card-name'))?.textContent),
    ['Still water', 'Ripple', 'Swell', 'Breaking wave'],
  );
  assert.equal(cards[1]?.getAttribute('aria-pressed'), 'true');
});

test('draws the previews with the measured structure', async () => {
  const host = await drawn(new FakeWaves());
  cardsOf(host).forEach((card, index) => {
    const parts = previewOf(card).children;
    const drawnLayout = parts.map((part) => (part.hasAttribute(PAGE_ATTRIBUTE) ? 'page' : part.getAttribute(ROW_ATTRIBUTE)));
    assert.deepEqual(drawnLayout, layout((WAVES[index] as WaveInfo).preview));
  });
  const swell = previewOf(cardsOf(host)[2] as DomNode).children;
  assert.deepEqual(swell.map((part) => part.getAttribute('data-width')), ['full', 'fit', null, 'fit', 'full']);
  assert.equal(swell[1]?.children.length, 2);
  assert.equal(swell[3]?.children.length, 4);
});

test('asks for a confirmation before replacing buttons that match no wave', async () => {
  const waves = new FakeWaves();
  waves.confirmation = true;
  const host = await drawn(waves);
  cardsOf(host)[2]?.click();
  await settle();
  assert.deepEqual(waves.chosen, []);
  const confirm = host.descendants().find((node) => node.hasAttribute('data-vivarcdi-confirm'));
  confirm?.click();
  await settle();
  assert.deepEqual(waves.chosen, [['swell', true]]);
});

test('the page says when still water loses edits', async () => {
  const waves = new FakeWaves();
  waves.confirmation = true;
  const host = await drawn(waves);
  const status = host.descendants().find((node) => node.hasAttribute(STATUS_ATTRIBUTE));
  cardsOf(host)[0]?.click();
  await settle();
  assert.ok(status?.textContent.includes(CONFIRM_LOSS_TEXT));
  cardsOf(host)[2]?.click();
  await settle();
  assert.ok(status?.textContent.includes(CONFIRM_TEXT));
  assert.deepEqual(waves.asked, ['still-water', 'swell']);
  assert.deepEqual(waves.chosen, []);
});

test('the page does not ask when the current wave is chosen again', async () => {
  const waves = new FakeWaves();
  waves.confirmation = true;
  const host = await drawn(waves);
  cardsOf(host)[1]?.click();
  await settle();
  assert.deepEqual(waves.chosen, [['ripple', false]]);
  assert.equal(host.descendants().some((node) => node.hasAttribute('data-vivarcdi-confirm')), false);
});

test('chooses a wave without a confirmation when none is needed', async () => {
  const waves = new FakeWaves();
  const host = await drawn(waves);
  cardsOf(host)[3]?.click();
  await settle();
  assert.deepEqual(waves.chosen, [['breaking-wave', false]]);
});
