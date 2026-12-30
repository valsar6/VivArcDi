import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROW_ATTRIBUTE } from '../../src/modules/settingspage/bridge/PreviewDrawing.js';
import type { PreviewShape, WavesApi } from '../../src/modules/settingspage/bridge/WavesProtocol.js';
import { CurrentLayout, PLAIN_ROWS } from '../../src/settings/look/CurrentLayout.js';
import { IconSection } from '../../src/settings/sections/IconSection.js';
import { ThemesSection } from '../../src/settings/sections/ThemesSection.js';
import { WavesSection } from '../../src/settings/sections/WavesSection.js';
import { WebsiteAppearanceSection } from '../../src/settings/sections/WebsiteAppearanceSection.js';
import type { SettingsSection } from '../../src/settings/SettingsSection.js';
import { BAR_ATTRIBUTE, PAGE_ATTRIBUTE, WINDOW_ATTRIBUTE } from '../../src/settings/widgets/WindowDrawing.js';
import { Palettes } from '../../src/shared/look/Palettes.js';
import type { DomNode } from '../core/dom.js';
import { sectionSetUp, settle } from './support.js';

const SWELL: PreviewShape = { before: [{ kind: 'group', width: 'fit', items: 2 }], after: [{ kind: 'row', width: 'full', items: 1 }] };

class FakeWaves implements WavesApi {
  public change: (id: string | null) => void = () => undefined;
  public waves: WavesApi['waves'] = () =>
    Promise.resolve([
      { id: 'still-water', name: 'Still water', italianName: '', icon: '', keepsCopy: false, preview: PLAIN_ROWS },
      { id: 'swell', name: 'Swell', italianName: '', icon: '', keepsCopy: true, preview: SWELL },
    ]);

  public current: WavesApi['current'] = () => Promise.resolve('swell');
  public needsConfirmation: WavesApi['needsConfirmation'] = () => Promise.resolve(false);
  public choose: WavesApi['choose'] = () => Promise.resolve();
  public onChange: WavesApi['onChange'] = (listener) => {
    this.change = listener;
    return (): void => undefined;
  };
}

const having = (host: DomNode, mark: string): DomNode[] => host.descendants().filter((node) => node.hasAttribute(mark));
const rowsOf = (drawing: DomNode): Array<string | null> => having(drawing, ROW_ATTRIBUTE).map((row) => row.getAttribute(ROW_ATTRIBUTE));

async function drawn(section: SettingsSection): Promise<DomNode> {
  const { host, element, services } = sectionSetUp();
  section.render(element, services);
  await settle();
  return host;
}

test('draws a window in every look card', async () => {
  for (const [section, count] of [[new ThemesSection(), 5], [new WavesSection(new FakeWaves()), 2], [new WebsiteAppearanceSection(null), 3]] as const) {
    const cards = having(await drawn(section), 'data-vivarcdi-card');
    assert.equal(cards.length, count, section.id);
    for (const card of cards) {
      const [drawing] = having(card, WINDOW_ATTRIBUTE);
      assert.ok(drawing !== undefined, section.id);
      assert.equal(drawing.getAttribute('aria-hidden'), 'true');
      assert.equal(having(drawing, BAR_ATTRIBUTE).length, 1);
      assert.equal(having(drawing, PAGE_ATTRIBUTE).length, 1);
      assert.ok(drawing.descendants().every((node) => node.textContent === ''), 'the name of the card says it all');
    }
  }
  const icons = await drawn(new IconSection(null as never));
  assert.equal(having(icons, WINDOW_ATTRIBUTE).length, 0, 'an application icon stays a picture');
});

test('gives each theme card the colors of its theme', async () => {
  const windows = having(await drawn(new ThemesSection()), WINDOW_ATTRIBUTE);
  const [light, , , dark, pure] = windows;
  assert.equal(light?.properties.get('--window-ground'), Palettes.css(Palettes.byName('arclight').gradient as never));
  assert.equal(dark?.properties.get('--window-ink'), Palettes.byName('arcdark').ink);
  assert.equal(pure?.properties.get('--window-ground'), Palettes.byName('arcdarkpure').space, 'a theme without a gradient has its space');
  assert.deepEqual(windows.map((drawing) => having(drawing, PAGE_ATTRIBUTE)[0]?.getAttribute(PAGE_ATTRIBUTE)), ['light', 'light', 'light', 'dark', 'dark']);
});

test('draws the pages a website choice asks for in the colors of the window', async () => {
  const windows = having(await drawn(new WebsiteAppearanceSection(null)), WINDOW_ATTRIBUTE);
  assert.deepEqual(windows.map((drawing) => having(drawing, PAGE_ATTRIBUTE)[0]?.getAttribute(PAGE_ATTRIBUTE)), ['light', 'dark', 'both']);
  assert.ok(windows.every((drawing) => drawing.properties.size === 0));
});

test('draws the theme cards with the current tab bar layout', async () => {
  const layout = new CurrentLayout();
  const host = await drawn(new ThemesSection(layout));
  assert.ok(having(host, WINDOW_ATTRIBUTE).every((drawing) => rowsOf(drawing).join() === 'row'));
  const waves = new FakeWaves();
  await layout.follow(waves);
  assert.ok(having(host, WINDOW_ATTRIBUTE).every((drawing) => rowsOf(drawing).join() === 'group,row'));
  waves.change(null);
  assert.ok(having(host, WINDOW_ATTRIBUTE).every((drawing) => rowsOf(drawing).join() === 'row'));
});
