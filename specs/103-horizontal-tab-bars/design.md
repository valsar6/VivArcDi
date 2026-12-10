# 103 Horizontal tab bars keep their tabs: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-10 (in chat) |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-10; Q-1 to Q-5 answered "as recommended") |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [035 Core layout](../035-core-layout/spec.md) (the anchor), [101 design](../101-fewer-style-recalcs/design.md) (`tabs-left` and `tabs-right` on `#browser` tell a vertical bar), [102](../102-whole-window-invalidations/spec.md) (no `:has()` on the window) |

It says **how**; the spec says **what**. Line numbers are those of branch commit `f8a6b735` (version
`0.91.5`, 2026-12-10).

## Cause

`src/styles/base.scss` lines 9-16 give the host `[data-vivarcdi-anchor]` (`TabBarAnchor`) `flex: none;
width: 100%` for a column. In a horizontal bar the host and Vivaldi's `.resize > .tab-strip` are flex
siblings in a row, the host takes the whole width and the strip is 0 px wide. Every module that draws a
section (Favorites grid, space header, folders, "+" row, private banner) goes through the one host, so
one place decides.

## Approach

```text
#browser class ──> TabBarPosition.isVertical ──> TabBarAnchor.#sync
  tabs-left / tabs-right       true   host before the tab list, sections inside (as today)
  anything else, no #browser   false  host and sections taken out of the document, entries kept
                                      │
class change of #browser ──> FrameTask ──> #sync again (FR-4)

base.scss: #browser[data-vivarcdi-active]:is(.tabs-left, .tabs-right) [data-vivarcdi-anchor] { column rules }
```

| Concern | Unit (new or changed) | File |
|---|---|---|
| Where the bar is (FR-5, AC-6) | `TabBarPosition.isVertical` (new) | `src/core/dom/TabBarPosition.ts` |
| No host in a horizontal bar, sections out (FR-2, FR-3, AC-3, AC-4) | `TabBarAnchor.#sync` | `src/core/dom/TabBarAnchor.ts` |
| Follow a move of the bar without a restart (FR-4) | `TabBarAnchor` watches the class of `#browser` | `src/core/dom/TabBarAnchor.ts` |
| Column rules only in a vertical bar (FR-6, AC-3, AC-7) | the host rule | `src/styles/base.scss` |
| Every module shares the same anchor (FR-3) | `TabBarAnchor.of` takes the `browser` selector | `PinnedFavorites`, `BookmarkFavorites`, `FirstTileArea` (and its caller `GridDragging`), `SidebarLook`, `SpaceHeader`, `Incognito`, `FolderSection` |
| Live proof (AC-1, AC-2, AC-5, AC-8) | three scenarios, one helper | `tests/live/scenarios/` |
| A live check named by two specs (AC-8 names the 081 scenario) | `LiveChecks.test.ts` accepts a scenario whose spec is any of those that name it | `tests/live/LiveChecks.test.ts` |

## The units

### TabBarPosition (FR-5, NFR-2, AC-6)

```ts
export class TabBarPosition {
  constructor(document: Document, browserSelector: string);
  public get vertical(): boolean;
  public get browser(): Element | null;
}
```

`vertical` is true only when `#browser` exists and carries `tabs-left` or `tabs-right`, the classes
Vivaldi sets from `vivaldi.tabs.bar.position` (spec 097 design, table of tab bar states; spec 101).
At the top and at the bottom `#browser` carries `tabs-top` and `tabs-bottom` (read on the lab, Vivaldi
8.3.4191.57, T5), and when the bar is hidden `tabs-off`. Reading what Vivaldi sets is FR-5; the size of the window is never read. A
missing `#browser`, or no such class, gives `false`, so when the position cannot be read the sections stay
out (NFR-2, AC-6): the failure mode is a missing section, never a section over the tabs. The selector is
the `browser` entry of the catalog (`src/selectors/8.1.json` line 2), never written in the class.

### TabBarAnchor (FR-2, FR-3, FR-4, Q-2)

`TabBarAnchor.of(document, selector, browserSelector)` and the constructor take the browser selector and
build one `TabBarPosition`. The constructor has four parameters already (`max-params` is 4), so the
last two become an options object `{ watch, watchBar, timing }`, all replaceable in tests.

`#sync` after the empty-entries check:

1. `position.vertical` false: `#withdraw()` removes the host from the document and each section from the
   host, keeps `#entries` and `#host`, and returns. No exception: `add` in a horizontal bar succeeds and
   the section waits (the caller's remover still works). The host is never created while the bar is
   horizontal (Q-2).
2. `position.vertical` true: as today (find the tab list, `#hostBefore`, append the entries in order).

`add` still throws when the bar is vertical and the tab list is missing (`strict`).

FR-4: today a change of position makes Vivaldi build a new container, which the document watcher
(`childList`, `subtree`) already sees, but a class flip alone is not a `childList` mutation. A second
watcher, `watchBar(browser, onChange)`, observes `attributes` with `attributeFilter: ['class']` on
`#browser` only (not `subtree`, so it costs one callback per class change of one element and adds no
style invalidation: NFR-1). It is created by `#watchDocument` once `#browser` exists (retried at each
sync) and stopped by `#dispose`. Both watchers call the same `FrameTask`, so a burst is one `#sync`.

Sections removed from the document keep their state in their module; the "+" row, the grid and the others
are drawn again by the next `#sync` when the bar is vertical, in order.

### base.scss (FR-6, AC-3, AC-7)

The rule at lines 9-16 becomes
`#{$root}#{$vertical-tabs} #{$anchor} { … same declarations … }` with `$vertical-tabs` from
`src/styles/_vivaldi.scss` line 6. A host that is still in the document for one frame after a move to the
top matches no rule, so it has `width: auto` and cannot take the bar. The `-webkit-app-region` rule at
lines 18-20 stays (it takes no space). No `:has()`, no new selector on the window (NFR-1).

### Call sites (FR-3)

Seven call sites pass `selectors.get('browser')` as the third argument; `FirstTileArea` gets a
`browserSelector` dependency next to `hostSelector`. Nothing else in those modules changes: they add
their sections as before and the anchor decides whether to show them.

## Requirements and criteria

| Item | Unit | Test or scenario |
|---|---|---|
| FR-1, AC-1 | no tab-bar rule of ours takes the strip's width | live `a top tab bar keeps its tabs` |
| FR-1, AC-2 | same, bottom | live `a bottom tab bar keeps its tabs` |
| FR-2, AC-3 | no host in a horizontal bar; the host rule needs a vertical bar | auto `the anchor takes no space in a horizontal bar` (`tests/core/dom/TabBarAnchor.test.ts`) |
| FR-3, AC-4 | `TabBarAnchor.#sync` withdraws the sections | auto `the sidebar sections stay out of a horizontal bar` (same file) |
| FR-4, AC-5 | class watcher, `#sync` both ways | live `moving the tab bar between a side and the top keeps the tabs`; auto `the sections follow a move of the bar` (same file, FR-4 with no AC of its own) |
| FR-5 | `TabBarPosition.vertical` reads the classes of `#browser` | auto `a bar is vertical only when Vivaldi marks the window left or right` (`tests/core/dom/TabBarPosition.test.ts`) |
| FR-6, AC-7 | the host rule under `:is(.tabs-left, .tabs-right)` with the old declarations | auto `the anchor keeps its column rules in a vertical bar` (`tests/styles/BaseAnchor.test.ts`) |
| FR-7, AC-8 | nothing changes in the popups; the bar has its strip again | live `site window at the bottom bar stays on a click inside and closes in each way` (existing) |
| NFR-1 | `attributeFilter` on one element, no `:has()` | `tests/styles/WholeWindowInvalidations.test.ts` (existing) stays green |
| NFR-2, AC-6 | `vertical` false without `#browser` or class | auto `an unreadable bar position keeps the sections out` (`tests/core/dom/TabBarAnchor.test.ts`) |
| NFR-3 | the rule is by class, not by platform | AC-9 manual, lab on stable and snapshot in CI |
| AC-9 | | manual, Tore (T7) |

## Compatibility

- Vertical bars: same host, same rules, same order of sections. The only difference is one more observer
  on `#browser`'s `class`.
- Hidden bar (`tabs-off`): the host is not drawn while it is hidden and comes back with the bar. The
  bar is not visible then, so nothing changes for the user.
- A Vivaldi that stops putting `tabs-left` and `tabs-right` on `#browser` makes the sections disappear
  (the failure of NFR-2); spec 101 and the single column already depend on the same two classes, and the
  selector check and the live scenarios of the Favorites grid turn red the day it happens.

## Risks

- **The classes at the top and bottom were inferred from 097.** T5 read `#browser`'s class at each position
  on 8.3.4191.57: `tabs-left`, `tabs-right`, `tabs-top`, `tabs-bottom`. Only the first two make the bar
  vertical, so the unit stands as designed.
- **A module reads its section's parent.** `FirstTileArea.element` returns null when the area has no
  parent, which is the right answer in a horizontal bar. Tests of the seven modules run in T2.
