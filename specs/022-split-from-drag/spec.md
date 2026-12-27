# 022 Split from a dragged tab

| | |
|---|---|
| Status | Approved |
| Phase | 2 |
| Owner | Tore |
| Approved | Tore, 2026-12-27 (in chat: "approvo tutto"): every open question as proposed; Q-6 accepted as proposed the same day (in chat: "accetto il consiglio") |
| Revised | 2026-12-27: how Vivaldi tiles is known, the drag comes first and the pinned split second; step 1 drags links and tiles only, tabs of today stay with Vivaldi (Q-6) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In Arc the user drags a tab onto the edge of the page and the two pages sit side by side; a divider sets
their widths, up to four panes work, and the combination can be kept as one pinned entry with a name and
an icon. Vivaldi 8.3 already tiles a **tab** dropped within 30% of an edge of the page, but not a link of the
folders or a Favorites tile, and it keeps no pinned split (see Q-6). This spec adds the gesture for what Vivaldi
leaves out, in two steps that ship one after the other: **step 1** splits by dragging a **link or a tile**,
**step 2** keeps a split as a pinned entry. The tabs of today keep Vivaldi's own drop areas.

Today VivArcDi already splits from the menu of a saved tab or tile
([056](../056-saved-tab-menu/spec.md), [057](../057-tile-menu/spec.md)) and from Peek
([002](../002-peek/spec.md)). Step 1 reuses the same tiling.

## User stories

- **US-1.** As a user, I want to drag a link of my folders onto the page to see both side by side, so that I do
  not open a window or look for a menu.
- **US-2.** As a user, I want to drag a Favorite the same way.
- **US-3.** As a user, I want to add a third and a fourth page to a split, and take one out again.
- **US-4.** As a user, I want to keep a pair of pages as one pinned entry with a name and icon, so that I can
  reopen the pair.

## Expected behavior

### Step 1: split by dragging

The user drags a link of the folders or a Favorites tile from the sidebar over the page. Near an edge of the page,
a tinted area covers the part where the dragged page will go, with rounded corners and the accent color of the
space: half of the page, or an equal share when a split is on screen (a third, then a quarter). The area follows
the pointer from edge to edge.

| Released | What happens |
|---|---|
| Near the left or right edge | The dragged page takes that part, side by side with the page on screen |
| Near the top or bottom edge | The dragged page takes that part, one above the other |
| Elsewhere, in the middle of the page included | Nothing of VivArcDi: the link or the tile does what it does today when released there, which is nothing |
| Escape during the drag | The area disappears and stays away until the next drag; nothing changes |

"Near" is the outer third of the page on that side; in a corner the closest edge wins. Vivaldi's own areas for
tabs use 30%; the third is kept here as approved.

- A link or a tile that has a tab in this workspace brings that tab; without one, its page opens in a new
  tab linked to it, as a click would do. The link or the tile stays in its place in the sidebar.
- The dragged page becomes the active one.
- A tab of today dragged over the page is Vivaldi's: VivArcDi draws no area and changes no tab, and Vivaldi
  tiles it, or opens a window for it, as it does without VivArcDi.
- Dropped on a page that is already split, the dragged page joins the split at that end, in the direction
  the split already has: left or right for pages side by side, top or bottom for pages one above the
  other. Only those two edges light up. A split has at most four pages; with four, no edge lights up.
- The tab of a link or a tile may already be in another split: it leaves that split first. A split left with one
  page is no longer a split.
- A link or a tile whose tab is the page on screen lights up nothing.
- The divider between the pages is Vivaldi's, and so is the menu item that ends the split. Closing a page of
  the split leaves the others.

### Step 2: a pinned split

The right-click menu of a tab in a split has **Pin split**. The split becomes one row among the folders and
links of the workspace, with the icons of its pages and a name made from their titles; it can be renamed and
given an icon as a pinned tab ([027](../027-rename-pinned-tabs/spec.md)). A click opens the pages with the
same direction and order, or brings them to the front when they are open. **Unpin split** in the menu of the
row removes it and leaves the open pages where they are.

### Where Arc and VivArcDi differ

- Arc mixes rows and columns in one split; here a split has one direction.
- Arc shows a split as one row of the list; here the tabs of a split keep their own rows until it is pinned.
- Dropping a tab onto another tab of the list keeps Vivaldi's meaning: it makes a stack.
- A tab dragged to the edge of the page is tiled by Vivaldi with its own areas (30% of the edge), which can mix
  rows and columns; the links and tiles VivArcDi tiles keep one direction for each split.

## Requirements

### Functional

- **FR-1.** WHILE a link row or a tile is dragged over the page, the module shows the drop area of the closest
  edge, within the outer third of the page.
- **FR-2.** A release on a drop area tiles the tab of the dragged link or tile with the page on screen, in the
  part that was shown, and makes it active.
- **FR-3.** A link or tile without a tab in the workspace opens one linked to it, and the saved item stays in its
  place.
- **FR-4.** A drop on a split adds the page at that end, up to four pages; a tab that was in another split leaves
  it.
- **FR-5.** A release outside the drop areas, or Escape, changes nothing: the link or the tile does what it does
  today when released there.
- **FR-6.** Step 2. "Pin split" stores the addresses, the order and the direction of the split as one entry of the
  workspace, which can be renamed and given an icon.
- **FR-7.** Step 2. A click on a pinned split opens the pages with the stored order and direction, reusing the tabs
  that are open.
- **FR-8.** WHILE a tab of today is dragged, the module draws nothing and leaves the drag to Vivaldi.

### Non-functional

- **NFR-1.** The drop areas are drawn over the page only during a drag of a link or a tile from the sidebar; with
  no such drag, nothing lies over the page.
- **NFR-2.** IF Vivaldi's tiling cannot be driven on a version, THEN no drop area is shown and the reason is logged
  once.
- **NFR-3.** The module `drag-split` is on by default and has a switch in the Features section of VivArcDi Settings.
- **NFR-4.** Works on macOS, Debian and Windows, with the tab bar on the left or the right.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a link or a tile is dropped on the left or right edge of the page, THE page SHALL be tiled side by side with the one on screen, the dropped one on that side. | live: `a link dropped on a side edge splits the page side by side`, live: `a tile dropped on a side edge splits the page side by side` |
| AC-2 | WHEN a link or a tile is dropped on the top or bottom edge, THE two pages SHALL be tiled one above the other. | live: `a link dropped on the top edge splits the page in two rows`, live: `a tile dropped on the bottom edge splits the page in two rows` |
| AC-3 | Step 2. WHEN the user pins a split, THE module SHALL store its addresses, order and direction. | auto: `stores a split with its layout` |
| AC-4 | Step 2. WHEN the user clicks a pinned split, THE module SHALL show its pages tiled as stored. | live: `a pinned split reopens its pages tiled` |
| AC-5 | WHILE the pointer is in the outer third of the page, THE drop area SHALL be on the closest edge. | auto: `picks the closest edge of the page` |
| AC-6 | WHILE the pointer is in the middle of the page, THE module SHALL show no drop area. | auto: `shows no drop area in the middle of the page` |
| AC-7 | WHEN the drag of a link or a tile ends without a drop on an area, THE module SHALL change no tab. | auto: `a drag that ends elsewhere changes no tab` |
| AC-8 | WHEN a link without a tab is dropped on an edge, THE module SHALL open its tab in the split and keep the link. | live: `a link dropped on an edge opens in the split and stays in its folder` |
| AC-9 | WHEN a tile is dropped on an edge, THE tile SHALL stay in the Favorites grid. | live: `a tile dropped on an edge opens in the split and stays in the grid` |
| AC-10 | WHEN a link or a tile is dropped on a split, ITS tab SHALL join the split at that end, in its direction. | auto: `a link or tile joins a split at the end where it is dropped` |
| AC-11 | WHILE a split has four pages, THE module SHALL show no drop area. | auto: `a split of four pages takes no more` |
| AC-12 | WHEN the tab of a link or a tile moves from one split to another, THE first split SHALL keep its other pages. | auto: `a page leaves its split before it joins another` |
| AC-13 | WHILE no link or tile is dragged, THE module SHALL keep no element over the page. | auto: `nothing lies over the page without a drag` |
| AC-14 | IF the tiling cannot be driven, THEN THE module SHALL show no drop area and log the reason once. | auto: `shows no drop area when tiling is not available` |
| AC-15 | WHEN Tore drags a link or a tile with the mouse or the trackpad, THE drop area SHALL follow the pointer without flicker. | manual |
| AC-16 | WHILE a tab of today is dragged, THE module SHALL show no drop area and change no tab. | auto: `a drag of a tab of today shows no drop area and changes no tab` |

## Out of scope

- More than four pages, and splits that mix rows and columns.
- Dropping a link or a tile on a split that Vivaldi built with rows and columns mixed: there is no
  drop area there, because a page joined to it would undo the mix (design D-1).
- The tabs of today dragged to the edge: Vivaldi's own areas do it (Q-6).
- Splitting the same tab with itself.
- Dragging a page out of a split with its title bar.
- Links dragged from inside a web page.

## Open questions

- [x] How does Vivaldi tile today? Probe and recording on Vivaldi 8.2 macOS (Tore, 2026-11-09): from the menu
  item "Tile" of a stack; there was no drag to the edge of the page. Vivaldi 8.3.4191.64 has one, on by default
  (`vivaldi.tabs.tiling.drag_and_drop`): see Q-6.
- [x] How does code trigger the tiling? By writing the same `tiling` group into the `vivExtData` of each tab, as
  the split of 056 does; confirmed on the lab Vivaldi on 2026-11-21 (056 design, F-1). No stack is needed, so the
  older text that made one is gone. The direction `row` is in use; `column` puts the pages one above the other.
  Measured on the lab Vivaldi 8.3.4191.64, macOS, on 2026-12-27: both directions work with two, three and four tabs.
- [x] **Q-1. Is the pinned split a second step?** Accepted (Tore, 2026-12-27): yes. The drag is the part people look for when
  they come from Arc, and it needs none of step 2.
- [x] **Q-2. Where is a pinned split shown?** Accepted (Tore, 2026-12-27): among the folders and links of the workspace. The
  Favorites grid shows one page for each tile and is the same in every workspace.
- [x] **Q-3. What does a drop in the middle of the page do?** Accepted (Tore, 2026-12-27): what Vivaldi does today, so that
  dragging a tab out into a window of its own still works.
- [x] **Q-4. Does an open split show as one row, as in Arc?** Accepted (Tore, 2026-12-27): not in step 1. The rows of today's
  tabs are Vivaldi's; only the pinned split of step 2, drawn by VivArcDi, is one row.
- [x] **Q-5. Does the page area receive the drag?** Accepted (Tore, 2026-12-27): the design phase probes it first, because a web page takes the drag events
  for itself, so the drop areas need an element over the page that appears when the drag starts. Measured on the lab
  Vivaldi 8.3.4191.64, macOS, on 2026-12-27, with a mouse driven by the system:
  - A link or a tile, which VivArcDi drags with the mouse: without an element over the page `window.html` stops
    getting `mousemove` once the pointer is on the page; with one it gets every move and the `mouseup`.
  - A tab of today: `window.html` gets `dragover` and `drop` over the page, with or without an element of ours.
    When our element takes the `drop` and stops it, Vivaldi still moves the tab to a new window, because it does
    so at the end of every drag that its own handlers did not see. When the `drop` goes on to Vivaldi, Vivaldi
    can tile with the edge of the drag before. So an element of ours cannot replace Vivaldi's drop areas for a tab.
- [x] **Q-6. Does step 1 leave the tabs of today to Vivaldi?** Answered (Tore, 2026-12-27, in chat: "accetto il
  consiglio"): yes. Vivaldi 8.3 shows its own drop area when a tab is dragged over the page: within 30% of an edge
  it tiles on that side, and in the middle it opens a new window. It can mix rows and columns in one split, which
  this spec does not allow for the links and tiles it tiles. VivArcDi adds the drop areas only for links of the
  folders and Favorites tiles; the criteria are rewritten to match, and AC-16 states that a tab of today is left
  alone.

## References

- Arc 101 student video 08:14-09:30; Project files: `video-arc/gap-list-arc-consolidata.md` (G3).
- Specs [002](../002-peek/spec.md), [012](../012-editable-folders/spec.md),
  [020](../020-drag-tab-to-favorites/spec.md), [027](../027-rename-pinned-tabs/spec.md),
  [056](../056-saved-tab-menu/spec.md), [057](../057-tile-menu/spec.md).
