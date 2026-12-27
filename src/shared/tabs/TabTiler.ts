import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { TabDataWriter } from '../../core/tabs/TabDataWriter.js';
import { TabData } from '../../core/tabs/TabData.js';
import type { TilingGroup, TilingLayout } from './TilingGroup.js';

const MAX_TILES = 4;
const MIN_TILES = 2;

export class TabTiler {
  #writer: TabDataWriter;
  #newId: () => string;

  /**
   * Tiles tabs side by side the way Vivaldi's own "Tile tabs" command does: by
   * writing a shared tiling group into each tab's `vivExtData`.
   *
   * @param tabs The tabs API.
   * @param newId Creates the id of a tiling group.
   */
  constructor(tabs: Pick<BrowserTabs, 'get' | 'update'>, newId: () => string = () => crypto.randomUUID()) {
    this.#writer = TabDataWriter.of(tabs);
    this.#newId = newId;
  }

  /**
   * @param tabIds Tabs to show side by side, from left to right, or from top to bottom.
   * @param layout `row` for side by side, `column` for one above the other.
   * @returns Resolves once every tab is marked.
   */
  public async tile(tabIds: number[], layout: TilingLayout = 'row'): Promise<void> {
    const id = this.#newId();
    await Promise.all(tabIds.map((tabId, index) => this.#mark(tabId, { id, index, layout, type: 'selection' })));
  }

  /**
   * Adds a tab to a split: the members are written first, together, and the new tab last, so that Vivaldi
   * redraws once and in the right order.
   *
   * @param group The split on screen.
   * @param tabId The tab to add.
   * @param end Where the tab goes: before the first member or after the last.
   * @returns Resolves once every tab is marked.
   * @throws {Error} When the split would have more than four tabs; nothing is written.
   */
  public async join(group: TilingGroup, tabId: number, end: 'before' | 'after'): Promise<void> {
    if (group.tabs.length >= MAX_TILES) {
      throw new Error(`A split holds at most ${MAX_TILES} tabs`);
    }
    const order = end === 'before' ? [tabId, ...group.tabs] : [...group.tabs, tabId];
    await Promise.all(group.tabs.map((member) => this.#renumber(group, member, order.indexOf(member))));
    await this.#mark(tabId, { ...group.template, index: order.indexOf(tabId) });
  }

  /**
   * @param group The split the tab is in.
   * @param tabId The tab to take out; the others keep their order, and a lone one is untiled too.
   * @returns Resolves once the tabs are written.
   */
  public async leave(group: TilingGroup, tabId: number): Promise<void> {
    const rest = group.tabs.filter((member) => member !== tabId);
    await this.#mark(tabId, null);
    if (rest.length < MIN_TILES) {
      await this.untile(rest);
      return;
    }
    await Promise.all(rest.map((member, index) => this.#renumber(group, member, index)));
  }

  /**
   * @param tabIds Tabs to take out of their tiling group.
   * @returns Resolves once every tab is unmarked.
   */
  public async untile(tabIds: number[]): Promise<void> {
    await Promise.all(tabIds.map((tabId) => this.#mark(tabId, null)));
  }

  async #renumber(group: TilingGroup, tabId: number, index: number): Promise<void> {
    await this.#writer.write(tabId, (tab) => {
      const current = TabData.extDataOf(tab)['tiling'];
      const base = typeof current === 'object' && current !== null ? current : group.template;
      return TabData.with(tab, 'tiling', { ...base, index });
    });
  }

  async #mark(tabId: number, tiling: Record<string, unknown> | null): Promise<void> {
    await this.#writer.write(tabId, (tab) => TabData.with(tab, 'tiling', tiling));
  }
}
