# 087 A dropped tab keeps its Favorite link: design

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Approved | – |

Written after the spec was `Approved`. It says **how**; the spec says **what**. No new module, no
`config.json` option and no selector (NFR-2): the change sits in the favorites and pinned modules on
the Vivaldi versions VivArcDi supports today.

## Approach

Two small steps, one on each way a link is lost, plus one guard on the unpin, and every write stays
in the shared `TabDataWriter` (FR-8). No behavior depends on what Vivaldi writes: the verification
does nothing when the link survived.

### One shared verification step

The step is `LinkedTabs.verify(tabId, favorite)`, in `src/modules/favorites/LinkedTabs.ts`, next to
`link` because both write the same thing. The drop and the Favorite opener already hold a
`LinkedTabs`; both call `verify` right after they make a tab the pinned tab of a Favorite (FR-7,
Q-2 answered).

`verify` builds its write through the shared `TabDataWriter`, so it reads the tab again when its turn
comes and writes only a tab of its own window (FR-8). The decision is made on that fresh copy, which
is the one the write uses:

1. Read the fresh tab; when `TabData.ownOf(tab).favoriteId` is this Favorite's id, stop: no write,
   no log (the common case, and the case on every Vivaldi that keeps the key).
2. Otherwise write the link once, exactly as `link` does, with `TabData.withOwn(tab, { favoriteId:
   favorite.id, pinnedUrl: favorite.url })` and no extra workspace. `withOwn` (`TabData.ts:116-128`)
   keeps every other key of `vivExtData`, Vivaldi's `tiling` and `workspaceId` included, so the tab
   stays in its tiling group (FR-3, AC-6).
3. On success log the repair at warn level; on a rejected write log an error, swallow it and leave
   the tab as it is (FR-4, AC-5, Q-4 answered).

The read is the writer's own read, so the whole verification costs one read and at most one write
(NFR-1). A write that fails is caught inside `verify`, so the caller's favorite and tab are never
removed and Vivaldi is never blocked.

```ts
export type LinkedTabsApi = Pick<BrowserTabs, 'query' | 'get' | 'update'>;

export class LinkedTabs {
  constructor(tabs: LinkedTabsApi, logger: Logger = new Logger('VivArcDi:favorite-links'));
  public async snapshot(): Promise<LinkSnapshot>;
  public async link(tabId: number, favorite: Favorite, workspaceId: unknown): Promise<void>;
  public async verify(tabId: number, favorite: Favorite): Promise<void>;
  public async sync(favorites: Favorite[]): Promise<void>;
}
```

`link` and `verify` share one private builder, `LinkedTabs.#linked(tab, favorite, workspaceId)`, so
there is one place that knows the stored shape. `logger` is optional, as `TabDataWriter`'s is; the
three production call sites pass theirs.

### Where the drop and the opener call it

- `FavoriteDrop.#pin` (`FavoriteDrop.ts:101-109`) keeps its try/catch rollback around `link` and the
  pin, and calls `verify` **after** it. A failed verification never reaches the rollback, so the new
  Favorite stays (FR-4).
- `FavoriteOpener.#openNew` (`FavoriteOpener.ts:68-73`) calls `link` and then `verify` on the created
  tab. When the link survives, `verify` only reads; when a later pin drops it, the opener cannot skip
  the repair (FR-7).

Both dependencies widen from `Pick<LinkedTabs, 'link'>` and `Pick<LinkedTabs, 'snapshot' | 'link'>` to
include `'verify'`; the constructor arity of neither class changes.

### The unpin counts only when the tab is really unpinned

`SavedAddresses.forget` (`SavedAddresses.ts:47-53`) already writes through the shared
`TabDataWriter`. Its change function now reads the fresh `tab.pinned` before removing anything:

- `tab.pinned === true` (a stale `pinned:false` for a tab that is still pinned): return null, so
  neither `favoriteId` nor `pinnedUrl` is removed; the favorite link and the own page stay (AC-2).
- otherwise (really unpinned): remove `favoriteId` and `pinnedUrl`, as today.

The read is the writer's fresh read, so the check obeys the own-window rule of 042 without a second
read (FR-5, FR-8). `PinWatcher.#follow` (`PinWatcher.ts:46-59`) still calls `forget` on a reported
unpin; it needs no change, because the decision moved to the fresh read.

```ts
public async forget(tabId: number): Promise<void> {
  await this.#writer.write(tabId, (tab) => {
    if (tab.pinned === true) {
      return null;
    }
    const { favoriteId, pinnedUrl } = TabData.ownOf(tab);
    const linked = favoriteId !== undefined || pinnedUrl !== undefined;
    return linked ? TabData.withOwn(tab, { favoriteId: undefined, pinnedUrl: undefined }) : null;
  });
}
```

### Why the writes do not race

After the pin, `PinWatcher` may also see `pinned: true` and save the own page. Both it and `verify`
use the same `TabDataWriter.of(tabs)` for the window: one queue per tab, each write reads the tab
again and keeps the keys the other set. Whichever runs second preserves the first's keys, so the link
survives either order.

```text
drop      ──link──▶ LinkedTabs ──┐
          ──pin───▶ Vivaldi may drop vivarcdi
          ──verify▶ LinkedTabs ──┤ ─▶ TabDataWriter (one queue per tab, fresh read) ─▶ vivExtData
opener    ──create pinned + link─┤        keep Vivaldi's tiling and workspaceId
                                 ┘        absent link? write once, warn : stop
                                          write fails? error, tab kept

unpin event ─▶ PinWatcher.forget ─▶ same writer: pinned? keep : remove favoriteId + pinnedUrl
```

### Rejected alternatives

- **A retry on every tab update (Q-1)**: it fights Vivaldi's own updates and can undo a deliberate
  unlink; one verification per pin is enough.
- **A filter on `vivExtData.tiling` in `tilesOf` (Q-3)**: measured to make the symptom worse; a
  linked tab is already excluded, so restoring the link is the fix.
- **A new dependency object on `FavoriteOpener`**: the class is at the four-parameter limit; widening
  its existing `LinkedTabs` pick needs no constructor change.
- **Logging in the drop and the opener separately**: two copies of the repair rule and the text; the
  step logs once (DRY, NFR-3).

## Components

| Class or file | Change | Pattern |
|---|---|---|
| `src/modules/favorites/LinkedTabs.ts` | Optional `logger`; new `verify(tabId, favorite)`; the private `#linked` builder shared with `link` | Template method |
| `src/modules/favorites/FavoriteDrop.ts` | `links: Pick<LinkedTabs, 'link' \| 'verify'>`; `#pin` calls `verify` after the try/catch | |
| `src/modules/favorites/FavoriteOpener.ts` | `links: Pick<LinkedTabs, 'snapshot' \| 'link' \| 'verify'>`; `#openNew` calls `verify` after `link` | |
| `src/modules/favorites/BookmarkFavorites.ts` | `new LinkedTabs(tabs, logger)` (`:68`) | |
| `src/modules/favorites/GridDragging.ts` | `new LinkedTabs(tabs, logger)` (`:74`); the drop gets it (`:78`) | |
| `src/modules/favorites/TileLinkCommands.ts` | `new LinkedTabs(tabs, logger)` (`:73`) | |
| `src/modules/pinned/SavedAddresses.ts` | `forget` returns null while the fresh tab is still pinned | Guard clause |

No change to `PinWatcher.ts`, `PinnedFavorites.ts` (`tilesOf` already drops linked tabs, `:105`) or
`TabData.ts`: the repair reuses `withOwn`.

### Log lines (NFR-3)

One line per outcome, each naming the tab and the Favorite through its title:

- repaired, at warn level:
  `` `Restored the Favorite link of tab ${tabId} ("${favorite.title}")` ``
- not repaired, at error level, with the error as the second argument:
  `` `Could not restore the Favorite link of tab ${tabId} ("${favorite.title}")` ``

A verification that found the link, or that the writer skipped because the tab belongs to another
window, logs nothing.

## Tests

Names identical to the `auto:` checks; the `live:` check is the scenario. The tests fail on the base
before their task's code.

| AC | Test | File |
|---|---|---|
| AC-1 | `keeps the link to the favorite after the tab is pinned` | `tests/modules/favorites/FavoriteDrop.test.ts` |
| AC-2 | `keeps the favorite link when a stale unpin arrives` | `tests/modules/pinned/PinnedTabs.test.ts` |
| AC-3 | `a pinned tab of a favorite never becomes a pinned tile` | `tests/modules/favorites/FavoriteDrop.test.ts` |
| AC-4 | `restores the link dropped by the pin` | `tests/modules/favorites/FavoriteDrop.test.ts` |
| AC-5 | `logs the link it could not restore` | `tests/modules/favorites/FavoriteDrop.test.ts` |
| AC-6 | `keeps the tiling group when it restores the link` | `tests/modules/favorites/FavoriteDrop.test.ts` |
| AC-7 | `a dropped tab shows once in the favorites` | `tests/live/scenarios/a-dropped-tab-shows-once-in-the-favorites.live.ts` |

- **The pin-dropping fake.** `PinDroppingTabs extends LinkingTabs`, in
  `tests/modules/favorites/linked.ts`. On `update(tabId, { pinned: true })` it keeps Vivaldi's keys
  (`workspaceId`, `tiling`) and drops only `vivarcdi`, copying what a Vivaldi rewrite does; a
  `failRepair` flag makes the next `vivExtData` write reject. The drop tests take it through a `setup`
  parameter (default `LinkingTabs`); the log assertions build a `Logger('test', sink)` over a
  `SilentSink` from `tests/loader/fakes.ts` and read `sink.lines`.
- **AC-1** pins a tab through the drop with `PinDroppingTabs` and expects `favoriteId` to be the new
  Favorite's id afterwards. On the base the fake leaves no link.
- **AC-3** uses the same drop and asserts `PinnedFavorites.tilesOf` over the window tabs has no entry
  for the dropped tab's id; an active tab in the same workspace is included so the tab would qualify
  as a tile were it unlinked. On the base it does.
- **AC-4** repeats AC-1 and expects one warn line naming the tab id and the Favorite title, plus the
  restored link.
- **AC-5** sets `failRepair`: `add` still returns `added`, the bookmark stays in the folder, the tab
  stays pinned without the link, and one error line names the tab and the Favorite.
- **AC-6** starts the tab with `vivExtData` holding a `tiling` group and a link; after the drop the
  tab's `tiling` is unchanged and the link is back.
- **AC-2** emits a `pinned:false` update without changing the stored tab (`staleUnpin(tabs, id)`),
  starts a `PinWatcher`, and expects `favoriteId` and `pinnedUrl` to remain. On the base `forget`
  removes both.

## Vivaldi interface

None new. The live scenario reads the existing marks: the Favorites grid is `[data-vivarcdi-tiles]`,
the pinned grid adds `[data-vivarcdi-tile-source="pinned"]`, a tile is `[data-vivarcdi-tile="<id>"]`,
and Vivaldi's tab wrapper is `.tab-wrapper` with `data-id="tab-<id>"` (`selectors/8.1.json`).

## Configuration

None. No new option, selector, permission or storage key (NFR-2).

## Risks

| Risk | Mitigation |
|---|---|
| The rewrite hypothesis is unmeasured (042's probe T3 is open): Vivaldi may not drop the key on every pin | `verify` stops on a surviving link, so it changes nothing on a Vivaldi that keeps it; AC-7 measures the real path on a lab Vivaldi, with Tore's agreement |
| A restore write fails, so the page keeps the wide tile | One error line names the tab and the Favorite (NFR-3); the Favorite and the tab are left as they are, no untile handshake (FR-4) |
| `PinWatcher`'s own-page save and `verify` write the same tab after the pin | Both go through the shared `TabDataWriter`: one queue per tab, a fresh read on each write, so each keeps the other's keys |
| AC-7 has no precedent and drags a tab out of the tab list | `TabDragRelease` follows `TabPointerDrag`'s `mousedown`/`mousemove`/`mouseup`; the scenario dispatches them with `buttons: 1` through `driver.evaluate`, because `driver.drag` sends no `buttons` and `TabPointerDrag` ends the drag on `buttons === 0`. The events are untrusted, so they do not drive Vivaldi's own drag; the module's pointer path is what is under test. If Vivaldi turns it into an HTML5 drag, the same class accepts the `drop`. Written but run only with Tore's agreement |
| The AC-7 drag never starts because the synthetic pointer does not pass Vivaldi's own drag | The scenario fails loudly with the drop's state; it is the one live check, kept out of `make check` (NFR-4) |
| `LinkedTabs` grows past the 200-line limit | The new members add under 30 lines; `#linked` replaces the body of `link` |

## Amendment of 2026-12-30: a dropped tab stays in its window (issue #380)

The change is in `TabDragRelease`, which the Favorites and the folders share, so both places get it.

- **What Vivaldi does.** Its `drop` listener on the window sets a flag and, for a tab of its own window, moves the
  tab to a new window. At the end of the drag it reads the flag: when it is set, it clears it and stops; when it is
  not, it moves the tab too. Read in the bundle of 8.3.4191.69.
- **The step.** After `release` took the pressed tab, `#keepFromVivaldi` stops the propagation of the drop and
  dispatches `new Event('drop')` on the window. That event has no `dataTransfer`, so Vivaldi's listener sets the flag
  and returns. The end of the drag then clears the flag, which is what FR-10 needs.
- **When not.** `TabEntries.includes` reads the ids of the drop. When the pressed tab is not one of them, the drag
  came from another window and Vivaldi gets the drop as before. The same holds outside every target (FR-11).
- **Risk.** The step depends on Vivaldi's own listener. If a version changes it, the tab goes to a new window again
  and AC-10 to AC-12 fail in the lab.

### Tests of the amendment

| AC | Test | File |
|---|---|---|
| AC-8 | `tells Vivaldi that a taken drop was handled` | `tests/shared/dragdrop/TabDragRelease.test.ts` |
| AC-9 | `leaves a drop outside the targets to Vivaldi` | `tests/shared/dragdrop/TabDragRelease.test.ts` |
| AC-10 | `a tab dragged sideways into the favorites stays in its window` | `tests/live/scenarios/`, one file per scenario |
| AC-11 | `a tab dragged sideways into the folders stays in its window` | the same |
| AC-12 | `a second tab dragged sideways also stays in its window` | the same |

The scenarios share `systemDrag.ts`, which moves the pointer of the system with `xdotool`: both workflows that run the
lab on Linux install it. On another system the scenario throws `NotCheckedHere` and the report says `not checked`, so
a missing pointer is neither a pass nor a failure.
