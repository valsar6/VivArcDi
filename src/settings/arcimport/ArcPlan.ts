import type { WorkspaceRoots } from '../../modules/folders/tree/WorkspaceRoots.js';
import type { SpaceColor } from '../../shared/look/SpaceColor.js';
import type { ArcNode, ArcSidebar } from './ArcSidebar.js';
import { WebAddress } from './WebAddress.js';

export const OPEN_TABS_FOLDER = 'Open tabs from Arc';

const NAMELESS_SPACE = 'Space';
const FIRST_REPEAT = 2;

/** What the user chose in the preview. */
export interface ArcChoices {
  readonly favorites: boolean;
  /** Positions of the chosen spaces in the file. */
  readonly spaces: ReadonlySet<number>;
  readonly openTabs: boolean;
}

/** The options of the modules that show what is imported. */
export interface PlanOptions {
  readonly favoritesFolder: readonly string[];
  readonly roots: Pick<WorkspaceRoots, 'rootFor' | 'base'>;
  readonly maxDepth: number;
}

export interface ItemCounts {
  readonly folders: number;
  readonly links: number;
}

/** One row of the preview. */
export interface PreviewRow extends ItemCounts {
  readonly name: string;
  readonly openTabs: number;
}

/** What goes into one bookmark folder. */
export interface ImportTarget {
  /** Titles of the folder, from the outer one. */
  readonly path: readonly string[];
  /** The workspace that shows the folder, or null for the Favorites. */
  readonly workspace: string | null;
  readonly nodes: readonly ArcNode[];
  /** The color the space had in Arc, or null. */
  readonly color: SpaceColor | null;
}

export interface ImportPlan {
  readonly targets: readonly ImportTarget[];
  /** Links left out because their address is not a web page. */
  readonly notWebPages: number;
  /** Folders nested deeper than the sidebar shows. */
  readonly foldersTooDeep: number;
}

const linksOf = (nodes: readonly ArcNode[]): readonly ArcNode[] => nodes.flatMap((node) => (node.kind === 'link' ? [node] : linksOf(node.children)));
const foldersOf = (nodes: readonly ArcNode[]): number => nodes.reduce((sum, node) => (node.kind === 'link' ? sum : sum + 1 + foldersOf(node.children)), 0);
const webOnly = (nodes: readonly ArcNode[]): readonly ArcNode[] =>
  nodes.flatMap((node): readonly ArcNode[] => {
    if (node.kind === 'folder') {
      return [{ ...node, children: webOnly(node.children) }];
    }
    return WebAddress.of(node.url) === null ? [] : [node];
  });
const deeper = (nodes: readonly ArcNode[], levels: number): number =>
  nodes.reduce((sum, node) => (node.kind === 'link' ? sum : sum + (levels > 0 ? 0 : 1) + deeper(node.children, levels - 1)), 0);

export class ArcPlan {
  /**
   * @param sidebar What the file holds.
   * @returns The distinct web pages among the Favorites, and one row for each space in Arc's order.
   */
  public static preview(sidebar: ArcSidebar): { readonly favorites: number; readonly spaces: readonly PreviewRow[] } {
    const names = ArcPlan.#names(sidebar);
    return {
      favorites: ArcPlan.#favorites(sidebar).length,
      spaces: sidebar.spaces.map(({ pinned, open }, index) => {
        const kept = webOnly(pinned);
        return { name: names[index] ?? NAMELESS_SPACE, folders: foldersOf(kept), links: linksOf(kept).length, openTabs: linksOf(webOnly(open)).length };
      }),
    };
  }

  /**
   * Turns the file and the choices into what is written where. It writes nothing.
   *
   * @param sidebar What the file holds.
   * @param choices What the user chose.
   * @param options The options of the modules that show the result.
   * @returns The folders to fill, the Favorites first, and what is left out.
   */
  public static of(sidebar: ArcSidebar, choices: ArcChoices, options: PlanOptions): ImportPlan {
    const names = ArcPlan.#names(sidebar);
    const chosen = sidebar.spaces.flatMap((space, index) => (choices.spaces.has(index) ? [{ space, name: names[index] ?? NAMELESS_SPACE }] : []));
    const spaces = chosen.map(({ space, name }): ImportTarget => {
      const nodes = [...webOnly(space.pinned), ...(choices.openTabs ? ArcPlan.#openTabs(space.open) : [])];
      return { path: ArcPlan.#rootOf(name, options), workspace: name, nodes, color: space.color };
    });
    const favorites: ImportTarget[] = choices.favorites ? [{ path: options.favoritesFolder, workspace: null, nodes: ArcPlan.#favorites(sidebar), color: null }] : [];
    const read = [...(choices.favorites ? sidebar.favorites : []), ...chosen.flatMap(({ space }) => [...space.pinned, ...(choices.openTabs ? space.open : [])])];
    return {
      targets: [...favorites, ...spaces].filter(({ workspace, nodes }) => workspace !== null || nodes.length > 0),
      notWebPages: linksOf(read).length - linksOf(webOnly(read)).length,
      foldersTooDeep: spaces.reduce((sum, { nodes }) => sum + deeper(nodes, options.maxDepth), 0),
    };
  }

  static #favorites(sidebar: ArcSidebar): readonly ArcNode[] {
    const seen = new Set<string | null>();
    return linksOf(webOnly(sidebar.favorites)).filter((node) => {
      const address = node.kind === 'link' ? WebAddress.of(node.url) : null;
      return !seen.has(address) && seen.add(address);
    });
  }

  static #openTabs(open: readonly ArcNode[]): readonly ArcNode[] {
    const children = webOnly(open);
    return children.length === 0 ? [] : [{ kind: 'folder', title: OPEN_TABS_FOLDER, children }];
  }

  static #rootOf(name: string, { roots }: PlanOptions): readonly string[] {
    const root = roots.rootFor(name);
    return root.length > 0 ? root : [...roots.base, name];
  }

  static #names(sidebar: ArcSidebar): readonly string[] {
    const given = sidebar.spaces.map(({ name }) => name || NAMELESS_SPACE);
    const taken = new Set<string>();
    return given.map((name, index) => {
      const free = (candidate: string): boolean => !taken.has(candidate) && (candidate === name || !given.includes(candidate));
      let unique = given.indexOf(name) === index ? name : `${name} (${FIRST_REPEAT})`;
      for (let count = FIRST_REPEAT + 1; !free(unique); count += 1) {
        unique = `${name} (${count})`;
      }
      taken.add(unique);
      return unique;
    });
  }
}
