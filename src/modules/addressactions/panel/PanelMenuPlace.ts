/** Positions in the scrolled coordinates of the panel. */
export interface MenuPlaceRequest {
  panel: { scrollTop: number; height: number; width: number };
  tile: { top: number; bottom: number; left: number };
  menu: { width: number; height: number };
}

const GAP = 4;
const INSET = 8;

/**
 * Where the menu of a tile goes, inside the panel: below the tile when it fits in what is visible, else
 * above it, else at the bottom edge.
 *
 * @param request The panel, the tile and the size of the menu.
 * @returns The `top` and `left` of the menu in the panel.
 */
export function menuPlace({ panel, tile, menu }: MenuPlaceRequest): { top: number; left: number } {
  const end = panel.scrollTop + panel.height;
  const below = tile.bottom + GAP;
  const above = tile.top - GAP - menu.height;
  const left = Math.max(INSET, Math.min(tile.left, panel.width - INSET - menu.width));
  if (below + menu.height <= end) return { top: below, left };
  return { top: above >= panel.scrollTop ? above : end - menu.height, left };
}
