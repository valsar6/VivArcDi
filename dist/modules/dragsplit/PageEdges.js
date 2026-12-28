const ORDER = ["left", "right", "top", "bottom"];
const PARTS = 3;
class PageEdges {
  /** One third: the approved rule (Vivaldi uses 30%). */
  static SHARE = 1 / PARTS;
  /**
   * Chooses the edge of the page a pointer is closest to.
   *
   * @param point Pointer position, in the coordinates of `box`.
   * @param box Rectangle of the page area.
   * @param allowed Edges that may be chosen; filtered before the choice, so a disallowed edge never hides another.
   * @returns The allowed edge nearest to the pointer among those within the outer third (a tie goes to left, right,
   *   top, bottom in that order), or null outside the box or in the middle.
   */
  static closest(point, box, allowed) {
    const x = point.x - box.left;
    const y = point.y - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) {
      return null;
    }
    const distances = { left: x, right: box.width - x, top: y, bottom: box.height - y };
    const sizes = { left: box.width, right: box.width, top: box.height, bottom: box.height };
    const candidates = ORDER.filter((edge) => allowed.includes(edge) && distances[edge] < sizes[edge] * PageEdges.SHARE);
    let best = null;
    for (const edge of candidates) {
      best = best === null || distances[edge] < distances[best] ? edge : best;
    }
    return best;
  }
}
export {
  PageEdges
};
