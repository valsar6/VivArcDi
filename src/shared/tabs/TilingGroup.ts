import { TabData } from '../../core/tabs/TabData.js';

export type TilingLayout = 'row' | 'column';

export interface TilingGroup {
  readonly id: string;
  readonly layout: TilingLayout;
  /** Tab ids in the order of `index`. */
  readonly tabs: readonly number[];
  /** The tiling object of the first member, without `index`; a joining tab copies it. */
  readonly template: Readonly<Record<string, unknown>>;
  /** True when the members agree, their indexes are distinct integers and the window keeps no other direction. */
  readonly plain: boolean;
}

const MIN_MEMBERS = 2;

interface Member {
  readonly tabId: number;
  readonly tiling: Record<string, unknown>;
}

function isLayout(value: unknown): value is TilingLayout {
  return value === 'row' || value === 'column';
}

function tilingOf(tab: chrome.tabs.Tab): Record<string, unknown> | null {
  const tiling = TabData.extDataOf(tab)['tiling'];
  const usable = typeof tiling === 'object' && tiling !== null && !Array.isArray(tiling);
  return usable && typeof (tiling as Record<string, unknown>)['id'] === 'string' ? (tiling as Record<string, unknown>) : null;
}

function indexOf(member: Member): number {
  const index = member.tiling['index'];
  return typeof index === 'number' ? index : Number.NaN;
}

function directionsAgree(node: unknown, layout: TilingLayout): boolean {
  if (typeof node === 'number') {
    return true;
  }
  if (typeof node !== 'object' || node === null) {
    return false;
  }
  const { direction, first, second } = node as Record<string, unknown>;
  return direction === layout && directionsAgree(first, layout) && directionsAgree(second, layout);
}

function windowAgrees(windowData: string | undefined, id: string, layout: TilingLayout): boolean {
  if (windowData === undefined) {
    return true;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(windowData);
  } catch {
    return false;
  }
  const tiles = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>)['tiles'] : undefined;
  if (typeof tiles !== 'object' || tiles === null || !(id in tiles)) {
    return true;
  }
  return directionsAgree((tiles as Record<string, unknown>)[id], layout);
}

function membersOf(id: string, tabs: readonly chrome.tabs.Tab[]): Member[] {
  const members: Member[] = [];
  for (const candidate of tabs) {
    const tiling = tilingOf(candidate);
    if (tiling?.['id'] === id && candidate.id !== undefined) {
      members.push({ tabId: candidate.id, tiling });
    }
  }
  return members.sort((left, right) => indexOf(left) - indexOf(right));
}

function templateOf(tiling: Record<string, unknown>): Record<string, unknown> {
  const template = { ...tiling };
  delete template['index'];
  return template;
}

function isSound(members: readonly Member[], layout: TilingLayout): boolean {
  const indexes = members.map(indexOf);
  return (
    members.every((member) => member.tiling['layout'] === layout) &&
    indexes.every(Number.isInteger) &&
    new Set(indexes).size === indexes.length
  );
}

export class TilingGroups {
  /**
   * @param tab A tab of the window.
   * @param tabs Every tab of the window.
   * @param windowData The `vivExtData` text of the window, where Vivaldi keeps the directions of each group.
   * @returns The group the tab belongs to, or null when it is in none or alone in it.
   */
  public static of(tab: chrome.tabs.Tab, tabs: readonly chrome.tabs.Tab[], windowData?: string): TilingGroup | null {
    const id = tilingOf(tab)?.['id'];
    if (typeof id !== 'string') {
      return null;
    }
    const members = membersOf(id, tabs);
    if (members.length < MIN_MEMBERS) {
      return null;
    }
    const first = members[0]?.tiling ?? {};
    const layout = isLayout(first['layout']) ? first['layout'] : 'row';
    return {
      id,
      layout,
      tabs: members.map((member) => member.tabId),
      template: templateOf(first),
      plain: isSound(members, layout) && windowAgrees(windowData, id, layout),
    };
  }
}
