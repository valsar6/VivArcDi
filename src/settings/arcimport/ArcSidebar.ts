import type { SpaceColor } from '../../shared/look/SpaceColor.js';

/** A link or a folder of Arc's sidebar. */
export type ArcNode = ArcLink | ArcFolder;

export interface ArcLink {
  readonly kind: 'link';
  readonly title: string;
  readonly url: string;
}

export interface ArcFolder {
  readonly kind: 'folder';
  readonly title: string;
  readonly children: readonly ArcNode[];
}

export interface ArcSpace {
  /** The name given in Arc; empty when it had none. */
  readonly name: string;
  /** The pinned links and folders, above Arc's line. */
  readonly pinned: readonly ArcNode[];
  /** The open tabs, below Arc's line. */
  readonly open: readonly ArcNode[];
  /** The color of the space, or null when it had none. */
  readonly color: SpaceColor | null;
}

/** What VivArcDi reads of Arc's sidebar file. */
export interface ArcSidebar {
  /** The Favorites of every profile, one after the other. */
  readonly favorites: readonly ArcNode[];
  readonly spaces: readonly ArcSpace[];
}
