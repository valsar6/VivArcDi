# 116 Unread dot on Favorite tiles

| | |
|---|---|
| Status | Implemented |
| Phase | 5 |
| Owner | Tore |
| Approved | Tore, 2026-12-23 (in chat): Q-1 to Q-10 as proposed; Q-4 after three mockups (A Favorites only, B Favorites and pinned tiles, C also the list rows): B |
| Amended | 2026-12-23, approved by Tore (in chat: automate the checklist and run it on the live lab): AC-19 becomes `live`, AC-20 is split into AC-20 to AC-22, all `live`; no manual checklist remains. See [the amendment](#amendment-of-2026-12-23-the-checklist-on-the-lab) |
| Builds on | [107 Arc integrations](../107-arc-integrations/spec.md) (pattern P2, integrations 10 and 11: FR-1, FR-2, FR-3, FR-6, FR-10, NFR-1, NFR-2, AC-7), [001 Favorites grid](../001-favorites-grid/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Arc shows a small dot at the bottom right of a Favorite tile when the site has something unread
([107, pattern P2](../107-arc-integrations/spec.md#expected-behavior)): a dark dot for X, a red one for
WhatsApp ([the X still](https://cdn.sanity.io/images/e5fj2khm/arc-net/449253cd1dc52c67dc1a508018661dafd7a2ea96-1920x1200.jpg),
[the WhatsApp still](https://cdn.sanity.io/images/e5fj2khm/arc-net/e461c3e4fc425acd04579e11e437804d7b759557-1920x1200.jpg),
linked from Arc's server, not copied). Vivaldi already reads the count that sites put in their page
title, but shows it only on tab rows and web panel buttons, never on the tiles VivArcDi draws. This spec
adds the dot, in a module of its own, off until the user turns it on. It is the first of the 107
integrations to get its own spec (Tore, 2026-12-12 and 2026-12-22).

## User stories

- **US-1.** As an Arc user moving to Vivaldi, I want a dot on the tile of X or WhatsApp when there is
  something unread, so that I see it without opening the tab.
- **US-2.** As a user, I want the dot off until I turn it on in VivArcDi Settings, so that the tiles
  stay as they are for those who do not want it.
- **US-3.** As a user, I want the dot to need nothing but the tab I already have open, so that VivArcDi
  holds no password or token ([107 FR-2](../107-arc-integrations/spec.md#functional)).

## Expected behavior

While the module is on, a Favorite tile whose open tab has a title that starts with a count in
parentheses, such as "(3) Home / X", shows a small dot at its bottom right. When the title loses the
count the dot goes. The dot is a dot, not a number: Arc shows a dot, Vivaldi's own tab rows show the
number ([Q-2](#open-questions)).

### What Vivaldi already does ([107 FR-10](../107-arc-integrations/spec.md#functional))

Measured in Vivaldi 8.3.4191.64 (`bundle.js` and `prefs_definitions.json` of the installed copy, read
only, nothing run):

- A title rule, `/^\((?<n>\d+)\D*?\)\s+(?<title>.*$)/`, with two exceptions by address (Gmail and
  Fastmail). Zero gives no badge, three or more digits give `+`.
- The result is a `.button-badge` on tab rows and on web panel buttons, controlled by the preference
  `vivaldi.tabs.counter_detection` (default `true`, "Detect Page Title Notifications").
- `vivaldi.tabs.unread` marks tabs that changed in the background; it does not read titles.

So the count exists, but not on VivArcDi's own tiles: the tab of a Favorite is hidden from the list and
the tile is a separate element ([`FavoritesView.ts`](../../src/modules/favorites/FavoritesView.ts), the
`tileOf` method). Only the native fallback grid keeps the badge, at the top right
([001 AC-18](../001-favorites-grid/spec.md), `src/styles/favorites.scss` lines 102 to 110). What this spec
reuses: the same rule and, if [Q-7](#open-questions) is accepted, the same preference. What it adds: the
mark on the tiles, as a dot.

### Today and after

| | Today | After (module on) |
|---|---|---|
| Tile of a Favorite with an open tab titled "(3) Home / X" | No mark | Dot at the bottom right |
| Pinned tile under the Favorites, same title | No mark | Dot, like a Favorite |
| Pinned row of the tab list | Vivaldi's own number | Unchanged |
| Native fallback grid (no `chrome.tabs`) | Native badge, top right | Unchanged, no dot |
| Module off, private window | No mark | No mark, nothing added |

### Where the data comes from

Measured on `origin/main` (21beb0c7): the Favorites module draws two kinds of own tile with the same
view, `data-vivarcdi-tile="<bookmark id>"` for bookmark Favorites and, under them, the pinned tiles whose
root carries `data-vivarcdi-tile-source="pinned"` and whose id is the tab id
([`FavoritesView.ts`](../../src/modules/favorites/FavoritesView.ts),
[`PinnedFavorites.ts`](../../src/modules/favorites/PinnedFavorites.ts)). The tab of a bookmark Favorite
is found through the bookmark id in the tab's `vivExtData`, and the tab of the active workspace only is
the "linked" one ([`LinkedTabs.ts`](../../src/modules/favorites/LinkedTabs.ts)). `tab.title` is
available from `chrome.tabs` in the window; no service of `src/core` or `src/shared` watches titles
today. The tile is rebuilt whenever the signature of the Favorites changes
([`FavoritesView.show`](../../src/modules/favorites/FavoritesView.ts)), so a mark set on a tile element
is lost at a rebuild. No other element sits at the bottom right of an own tile today; the pinned minus
is at the right edge, vertically centred, on hover (`src/styles/_minus.scss`).

### What is measured and what is inferred

- **Measured:** everything above, from the code and the Vivaldi bundle.
- **Inferred, not measured:** the titles of the real sites. X is expected to put "(3) Home / X" and
  WhatsApp Web "(3) WhatsApp"; Gmail puts the count inside the title ("Inbox (3) - ..."), which is why
  Vivaldi has an exception for it. No real X or WhatsApp page was opened and no lab was run for this
  spec; the checks use a local page whose title is set by a script, because the module only ever sees
  the title.
- **Inferred, to be probed in the lab first:** that Vivaldi keeps the last `title` of a discarded tab
  ([Q-8](#open-questions)); the room at the bottom right next to the pinned minus (the size of the minus
  was not read); the behavior in compact mode, with the bar on the right or collapsed.
- **Inferred from the code of the module switches:** the overrides of the Settings page are applied
  before the modules start (`src/core/boot/ModuleOverrides.ts`), so a switch probably takes effect when
  the window starts again, not at once. To be confirmed against
  [075 FR-17 to FR-22](../075-settings-page/spec.md) ([Q-9](#open-questions)).

## Requirements

### Functional

- **FR-1.** The module `unread-dot` is off until the user turns it on in VivArcDi Settings
  (`"enabled": false` in `config.json`, the first module off by default). While off it adds no element,
  attribute or listener to the window, and its style is not applied.
- **FR-2.** WHILE on, a Favorite tile whose open tab has a title that matches the unread rule shows a
  dot at its bottom right. The rule is Vivaldi's: a title that starts with `(`, one or more digits, any
  non-digits, `)` and a space; a count of zero is not unread ([Q-1](#open-questions)).
- **FR-3.** The dot goes when the title no longer matches, the tab closes, the tab is discarded, or the
  active workspace changes to one where the tile has no tab.
- **FR-4.** The module reads only the title and the loaded state of tabs, through `chrome.tabs`. It
  stores nothing and calls no service ([107 FR-2](../107-arc-integrations/spec.md#functional)).
- **FR-5.** A tile with no open tab, or whose tab is discarded, shows no dot ([Q-8](#open-questions)).
- **FR-6.** The dot belongs to the tiles of the bookmark Favorites and to the pinned tiles under them
  ([Q-4](#open-questions)); the pinned rows of the tab list keep Vivaldi's own number.
- **FR-7.** The dot survives the rebuild of the tiles: after the Favorites change and the tiles are
  drawn again, the dot of an unread tile is there in the same pass, without a flash.
- **FR-8.** The dot sits at the bottom right of the tile, clear of the icon and of the pinned minus,
  in a theme accent colour token ([Q-3](#open-questions)).
- **FR-9.** The dot follows Vivaldi's preference `vivaldi.tabs.counter_detection`: off there, no dot
  ([Q-7](#open-questions)).
- **FR-10.** Only the tab of the active workspace counts, like the linked tab of a tile today
  ([Q-6](#open-questions)).
- **FR-11.** Only the title changes the dot: a click on the tile does not clear it
  ([Q-5](#open-questions)).
- **FR-12.** The native fallback grid (no `chrome.tabs`) shows no dot and keeps its own badge.
- **FR-13.** The module is listed, with its explanation, among the Features of VivArcDi Settings
  ([075](../075-settings-page/spec.md)).

### Non-functional

- **NFR-1.** The module never runs in a private window (`privateWindows = 'never'`)
  ([107 NFR-1](../107-arc-integrations/spec.md#non-functional)).
- **NFR-2.** The module needs no credential and no server of VivArcDi
  ([107 NFR-2](../107-arc-integrations/spec.md#non-functional)); a title that cannot be read shows no
  dot, and Vivaldi keeps working ([107 FR-3](../107-arc-integrations/spec.md#functional)).
- **NFR-3.** Constraint for the design, not a solution: modules never import each other
  (`tests/structure/ModuleBoundaries.test.ts`), so the module cannot use the classes of
  `src/modules/favorites`, and a file in `src/shared` must be used by two modules. How the module finds
  the tile of a tab and survives the rebuild is for `design.md`.
- **NFR-4.** The dot costs one attribute change on a tile; it does not invalidate the style of the whole
  window (the concern of specs 100 to 102).
- **NFR-5.** Works on macOS and Debian; the live checks run on the GitHub lab
  ([046](../046-live-verification/spec.md)).

## Acceptance criteria

`live` scenarios need the module enabled in the lab profile; a local HTTP page whose script sets
`document.title` to "(3) Lab" stands for X and WhatsApp (pattern of `tests/live/scenarios/linkSite.ts`
and `createTile` in `tests/live/scenarios/tile.ts`). The checks are written red before the code.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE module `unread-dot` SHALL be off in `config.json`. | auto: `unread-dot is off in config.json` |
| AC-2 | WHILE the module is off, THE window SHALL get no element, attribute or listener from it. | auto: `the module adds nothing while it is off` |
| AC-3 | THE unread rule SHALL accept "(3) Home / X", "(12) WhatsApp" and "(3 new) Lab", and SHALL reject "(0) Lab", "Home / X", "Inbox (3)" and "(Draft) Lab". | auto: `the unread rule reads a leading count in the title` |
| AC-4 | WHILE the tab of a tile has a title with a count, THE tile SHALL carry the dot. | auto: `a tile shows the dot while its tab title has a count` |
| AC-5 | WHEN the page of a Favorite sets its title to "(3) Lab", THE tile SHALL show the dot, and WHEN it sets "Lab", THE dot SHALL be gone. | live: `a tile shows a dot while its page title has a count` |
| AC-6 | WHERE the tile is a pinned tile under the Favorites, THE dot SHALL show and go like on a Favorite. | live: `a pinned tile shows the dot like a Favorite` |
| AC-7 | IF a tile has no open tab or its tab is discarded, THEN THE tile SHALL show no dot. | auto: `a tile with no loaded tab shows no dot` |
| AC-8 | WHEN the tiles are drawn again, THE dot of an unread tile SHALL be there. | auto: `the dot survives a redraw of the tiles` |
| AC-9 | WHEN the Favorites change while a tile is unread, THE tile SHALL show the dot after the rebuild. | live: `the dot stays after the favorites are rebuilt` |
| AC-10 | WHEN a tile shows the dot, THE dot SHALL lie in the bottom right quarter of the tile and SHALL NOT overlap the icon or the pinned minus. | live: `the dot sits at the bottom right of the tile` |
| AC-11 | WHILE `vivaldi.tabs.counter_detection` is off, THE module SHALL show no dot. | auto: `the dot follows the counter detection preference of Vivaldi` |
| AC-12 | WHILE the unread tab belongs to another workspace than the active one, THE tile SHALL show no dot. | auto: `a tab of another workspace gives no dot` |
| AC-13 | WHEN the user clicks a tile with the dot, THE dot SHALL stay while the title has a count. | auto: `a click on a tile does not clear the dot` |
| AC-14 | WHILE the native fallback grid is shown, THE module SHALL add no dot. | auto: `the native fallback grid gets no dot` |
| AC-15 | THE pinned rows of the tab list SHALL get no dot from the module. | auto: `a pinned row of the list gets no dot` |
| AC-16 | WHERE the module is registered, THE VivArcDi Settings Features section SHALL list `unread-dot` with an explanation. | auto: `unread-dot is listed in the Settings features` |
| AC-17 | THE module SHALL import no other module. | auto: `no module imports another module` |
| AC-18 | THE module SHALL NOT start in a private window. | auto: `the module does not start in a private window` |
| AC-19 | WHEN the user opens a private window with the module on, THE tiles there SHALL show no dot. | live: `a private window shows no dot` |
| AC-20 | WHEN a tile shows the dot, THE dot SHALL be a round mark 8 px wide and 8 px high. | live: `the dot is a small round mark` |
| AC-21 | WHILE Vivaldi shows a light theme or a dark theme, THE dot SHALL take the accent colour of the theme and SHALL keep a contrast of at least 3:1 against the colour behind it. | live: `the dot takes the accent colour on a light and a dark theme` |
| AC-22 | WHILE the pointer is over a pinned tile with the dot, THE dot SHALL NOT overlap the minus of the tile. | live: `the dot keeps clear of the minus under the pointer` |

`auto: no module imports another module` is the existing test of `tests/structure`; it is the check of
AC-17 and is not written anew. Every criterion is automated, so the feature has no manual checklist
([CONTRIBUTING](../../CONTRIBUTING.md), step 4); see the amendment below.

### Amendment of 2026-12-23: the checklist on the lab

Tore asked to run the manual checklist on the live lab instead of by hand. AC-19 was `manual` because the
lab had no private window ([110](../110-automate-manual/spec.md) names it as a later wave), and AC-20 was a
human judgement of the look. The amendment turns both into `live` checks:

- **AC-19.** The lab gains one capability, for this spec only: a scenario may open a private window, the lab
  starts the deployed payload in it as in the normal window, and the scenario acts on that window through
  its own driver. The scenario proves that the payload runs there (the activation mark of VivArcDi) and
  that no element of the window carries the dot while a tab of the window has a count in its title. A
  dot shown at the same time on a tile of the normal window proves that the module is on.
- **AC-20 to AC-22** replace the judgement with measures: the size and the shape of the dot (the design's
  8 px), its colour and contrast on a light and a dark theme of Vivaldi (3:1 is the WCAG minimum for a
  non-text mark), and the minus of a pinned tile under the pointer. AC-10 keeps the place in the tile.
- The rest of the old checklist was already covered: the dot leaving with the count (AC-5), a click that
  does not clear it (AC-13), the list rows (AC-15), a discarded tab (AC-7), the switch off (AC-2). The
  optional test on real X and WhatsApp pages is dropped: it needs accounts, and AC-3 checks their titles.

It changes how the criteria are checked, not what the module does.

## Out of scope

- The other 107 integrations: the P1 popovers (Gmail, calendars, Notion and the rest), the command bar,
  Picture in Picture, Spotify. Each is its own spec.
- A count on the tile, a sound or a system notification.
- Reading the page itself (WhatsApp's unread chats, X's notification list) through a page script; only
  the title is read.
- Changes to the native badge on tab rows, web panels or the native fallback grid.
- A per-site list, an opt-out per Favorite and a choice of colour (unless a question below changes this).

## Open questions

Each has a proposal; Tore decides at approval.

- [x] **Q-1.** Rule: only X and WhatsApp, or any Favorite? **Proposed:** generic, Vivaldi's own pattern
  (a title that starts with "(N)"), no per-site list. It covers X, WhatsApp and other sites for the same
  code, and gives the same answer as the native badge. A leading "(2) Steps" or "(1080p) video" is a rare false positive: Vivaldi's pattern accepts non-digits before the closing parenthesis, so "(1080p) " matches.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-2.** Dot or count? **Proposed:** a dot, as in Arc. The number stays on Vivaldi's tab rows.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-3.** Place and colour? **Proposed:** bottom right of the tile, in a theme accent colour token
  (not Arc's dark for X and red for WhatsApp, since one rule serves all sites); the exact inset is
  measured in the lab.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-4.** Which tiles? **Proposed:** the bookmark Favorites and the pinned tiles under them (the
  same view); the pinned rows of the list keep Vivaldi's own number.
  Answered (Tore, 2026-12-23): B, after the mockups.
- [x] **Q-5.** What clears the dot? **Proposed:** only the title losing its count; no clearing on click,
  because it would hide a real unread state.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-6.** Workspaces? **Proposed:** only the tab of the active workspace, like the linked tab of a
  tile today.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-7.** Vivaldi's `vivaldi.tabs.counter_detection`? **Proposed:** follow it; off there, no dot.
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-8.** Discarded tab? **Proposed:** no dot, because its title may be stale. To confirm with a lab
  probe whether Vivaldi keeps the title on discard (inferred, not measured).
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-9.** Default and switching? **Proposed:** off until turned on in VivArcDi Settings
  ([107 FR-1](../107-arc-integrations/spec.md#functional)), the first module off by default. Whether the
  switch applies at once or at the next start of the window is inferred, not measured: the overrides are
  applied before the modules start, so the proposal is to accept a restart of the window and say so in
  the explanation text, unless [075](../075-settings-page/spec.md) already gives a live switch
  (to check at design time).
  Answered (Tore, 2026-12-23): as proposed.
- [x] **Q-10.** Gmail? **Proposed:** no special case. Gmail is a P1 popover in 107; a Gmail title that
  matches the generic pattern shows the dot like any site, and Vivaldi's own Gmail exception is not
  copied.
  Answered (Tore, 2026-12-23): as proposed.

## References

- [107 Arc integrations](../107-arc-integrations/spec.md), pattern P2, integrations 10 and 11; its Draft
  pull request is #669. The stills of the demos:
  [X](https://cdn.sanity.io/images/e5fj2khm/arc-net/449253cd1dc52c67dc1a508018661dafd7a2ea96-1920x1200.jpg),
  [WhatsApp](https://cdn.sanity.io/images/e5fj2khm/arc-net/e461c3e4fc425acd04579e11e437804d7b759557-1920x1200.jpg).
- [001 Favorites grid](../001-favorites-grid/spec.md), whose out of scope lists notification badges read
  from the page title as a later revision.
- [075 VivArcDi Settings](../075-settings-page/spec.md), the Features section and the switches.
- [110 Automate the manual acceptance criteria](../110-automate-manual/spec.md), the rule for `manual`.
- [Arc Integrations](https://arc.net/integrations/twitter-x) and
  [WhatsApp](https://arc.net/integrations/whatsapp).
