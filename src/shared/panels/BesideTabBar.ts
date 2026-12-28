export interface PanelPlacement {
  /** The row the panel is aligned with. */
  row: DOMRect;
  /** The tab bar, so that the panel opens on the side away from it. */
  bar: DOMRect;
}

const EDGE_GAP = 8;

export class BesideTabBar {
  /**
   * Puts a panel beside the tab bar, on the side of the page, with its top at a row of the bar and
   * its bottom inside the window.
   *
   * @param panel The panel, already in the document.
   * @param placement Where the row and the tab bar are.
   */
  public static place(panel: HTMLElement, { row, bar }: PanelPlacement): void {
    const view = panel.ownerDocument.defaultView;
    const onRight = view !== null && bar.left > view.innerWidth / 2;
    const top = Math.max(EDGE_GAP, Math.min(row.top, (view?.innerHeight ?? row.top) - panel.offsetHeight - EDGE_GAP));
    panel.style.setProperty('top', `${top}px`);
    panel.style.setProperty(onRight ? 'right' : 'left', `${onRight ? (view?.innerWidth ?? 0) - bar.left : bar.right}px`);
  }
}
