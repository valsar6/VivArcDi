# 102 Fewer whole-window style invalidations: design

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Approved | – |

## Approach

Three independent changes, measured one by one with the invalidation benchmark.

**1. The site controls rules get a subject (FR-1, FR-2).** The six rules hang `:has()` on any element
inside the panel, so Chrome invalidates the whole window under `#browser` whenever a `:has()` state
changes. The elements they mean are created by VivArcDi itself, so each class marks its own element
when it creates it; no watcher is needed.

| Rule today | Replacement | Set by |
|---|---|---|
| `site-controls.scss:91` `[site-controls] :has(> [page-action])` | `[site-controls] [data-vivarcdi-page-actions]` | `PageActionsRow.start`, when it draws at least one action |
| `:92` `[site-controls] :has(> [extension-tile], > [extension-add])` | `[site-controls] [data-vivarcdi-extension-grid]` | `ExtensionGrid.start`; the grid always holds the Add tile |
| `:98` `… :has(> [page-action]) > :not([page-action])` | `… [data-vivarcdi-page-actions] > :not([page-action])` | as `:91` |
| `:99` `… :has(> [extension-add]) > :not([extension-tile], [extension-add])` | `… [data-vivarcdi-extension-grid] > :not(…)` | as `:92` |
| `:267` `[site-controls] :has(> [more])` | `[site-controls] [data-vivarcdi-panel-footer]` | `PanelFooter.start`; the footer always holds More |
| `:274` `… :has(> [more]) > [panel-menu]` | `… [data-vivarcdi-panel-footer] > [panel-menu]` | as `:267` |

Specificity does not change: `:has(> [attr])` and `[attr]` both count (0,1,0).

Kept: `favorites.scss:21` and `:25` (`[favorites] > :has(> .tab-position)`): their subject is a direct
child of the grid, which Chrome checks one level deep; removing them did not change the benchmark.

**2. The Favorites grid writes its layout once and only on change (FR-3).** `GridLayout.follow` takes
the extra tiles of a drag preview as an argument, so `FavoritesGrid.#layOut` makes one call instead of
`preview` then `follow`, and `#setColumns` writes `--vivarcdi-favorites-columns` only when the value
on the element differs. Q-2: `--vivarcdi-favorites-columns` is read only by the grid element itself
(`grid-template-columns`), so registering it with `@property` and `inherits: false` limits a change to
that element. T6 measured it on 2026-12-10: the write-once rule of this change had already cut
the cause to 475 elements and the property saved 61 more, under the 1,000 threshold, so it is not kept.

**3. The tab bar anchor writes its mark only when it is missing (Q-3).** `TabBarAnchor.#hostBefore`
sets `data-vivarcdi-anchor` only when the host does not have it.

Rejected alternatives:

- **Mark the panel's elements with a watcher.** Not needed: VivArcDi creates them.
- **Move the grid variables to another element.** The grid element is the one that reads
  `--vivarcdi-favorites-columns`; `inherits: false` gives the same effect without moving anything.
- **Rewrite `favorites.scss:21` and `:25`.** No measured gain; their subject is limited by `>`.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/styles/site-controls.scss`, `_tokens.scss` | The six rules of the table; tokens for the three marks | SCSS |
| `src/modules/addressactions/panel/PageActionsRow.ts`, `ExtensionGrid.ts`, `PanelFooter.ts` | Mark the element they create | Existing classes |
| `src/modules/favorites/GridLayout.ts`, `FavoritesGrid.ts` | One write per update, only on change | Existing classes |
| `src/styles/favorites.scss` | `@property --vivarcdi-favorites-columns` if T6 keeps it | SCSS |
| `src/core/dom/TabBarAnchor.ts` | Writes the mark only when missing | Existing class |
| `tests/styles/WholeWindowInvalidations.test.ts` | AC-1 on every compiled stylesheet, with a parser that splits selector lists only outside parentheses | Compiled CSS |
| `tests/modules/addressactions/panel/*.test.ts`, `tests/modules/favorites/GridLayout.test.ts`, `tests/core/dom/TabBarAnchor.test.ts` | AC-2, AC-3, AC-6 | Fakes |

AC-2 tests: `the page actions row marks itself when it holds an action`, `the extension grid marks
itself`, `the panel footer marks itself`.

## Vivaldi interface

No new selectors. New marks, all on elements VivArcDi creates: `data-vivarcdi-page-actions`,
`data-vivarcdi-extension-grid`, `data-vivarcdi-panel-footer`.

## Configuration

None.

## Risks

| Risk | Mitigation |
|---|---|
| A rewritten rule matches other elements than the `:has()` did | Computed styles of the open panel and of the grid before and after (T1, T8); match-set diff of old and new selectors with the panel open |
| The row of page actions draws no action and keeps a mark | The mark follows `drawn.length > 0`; a test covers the empty row |
| `inherits: false` hides the columns from an element that reads them | Only the grid element reads the variable today; the style test pins it, and T6 keeps the change only with a measured gain |
| `npm run live` cannot start on macOS 27 | As in 101: live checks on the benchmark's re-signed lab |
