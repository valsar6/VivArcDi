const GAP = 4;
const INSET = 8;
function menuPlace({ panel, tile, menu }) {
  const end = panel.scrollTop + panel.height;
  const below = tile.bottom + GAP;
  const above = tile.top - GAP - menu.height;
  const left = Math.max(INSET, Math.min(tile.left, panel.width - INSET - menu.width));
  if (below + menu.height <= end) return { top: below, left };
  return { top: above >= panel.scrollTop ? above : end - menu.height, left };
}
export {
  menuPlace
};
