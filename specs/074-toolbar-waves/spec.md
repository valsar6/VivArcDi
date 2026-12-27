# 074 Toolbar waves

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-28 (in chat) |
| Amended | 2026-12-27: choosing Still water while it is chosen changes nothing (FR-21, AC-40, AC-43), the current wave needs no confirmation (FR-22, AC-41, AC-42), and Still water chosen first leaves the user's own buttons (FR-23, AC-45; FR-6 and AC-7 changed). Approved by Tore, 2026-12-27 (in chat). See [the amendment](#amendment-of-2026-12-27-still-water-chosen-again). Second amendment of 2026-12-27: Still water says when it loses edits (FR-24 to FR-27, AC-46 to AC-54, Q-10 to Q-12). Approved by Tore, 2026-12-27 (in chat). See [it](#second-amendment-of-2026-12-27-still-water-says-what-it-loses) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Vivaldi's own toolbar editor only moves buttons between two lists around the tab strip, and its
default puts the workspace button on top and `New Tab` below the strip. Arc has a different shape:
the bottom of the column holds a new-tab button, the space switcher and a trash. This spec offers four
layouts of those two lists, named after waves and ordered from no effect to the most customized
interface (Still water is the way back, then three ready ones), each with its own icon, chosen from the
settings page of [075](../075-settings-page/spec.md):

| Name | Italian UI name | Layout |
|---|---|---|
| Still water | Specchio d'acqua | none: Vivaldi's own lists, the user customizes |
| Ripple | Increspatura | minimal for tabs: the buttons stay above the strip |
| Swell | Flutto | a thin top row, the actions below the strip |
| Breaking wave | Cavallone | nothing above the strip, a minimal row of buttons below it |

The lists alone do not give Arc's icon bar. Measured on 2026-11-28, with the lists of Breaking wave
the workspace button and `New Tab` are full-width rows, not three icons in one row. That compact look
is spec [076](../076-compact-breaking-wave/spec.md), which depends on this one. Breaking wave drops
`TabsTrash`: in Arc's bottom row the archive icon is VivArcDi's own (spec 077), and 076 builds the single
row.

A probe of 2026-11-28 (lab profile, Vivaldi 8.3.4191.47) found that the editor writes two list
preferences, `vivaldi.toolbars.tabbar_before` and `vivaldi.toolbars.tabbar_after`, so a layout is a
pair of lists, and a spike measured what a write does (see [Measured](#measured)). Only a restart of
a real profile is not proven. Spec [055](../055-tile-web-panel/spec.md) found a preference whose write
persisted but never reached the interface; here it does reach it.

Mockups (three waves; Still water was added later): [Toolbar waves](https://claude.ai/artifact/1GZq7xVP3D6H8MKnRmXyuG).

## User stories

- **US-1.** As a user who wants the tab bar closer to Arc's arrangement, I want to choose one of four layouts in
  one click, so that I do not assemble it button by button in Vivaldi's editor.
- **US-2.** As a user, I want to see what each layout looks like from its icon, so that I can choose
  without trying all four.
- **US-3.** As a user who customized the toolbars, I want my own lists saved before VivArcDi changes
  them, and a way back (Still water), so that I never lose the layout I built.
- **US-4.** As a user who edits the toolbar by hand after choosing a wave, I want VivArcDi to leave my
  edit alone.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| The user wants another toolbar layout | Opens Vivaldi's toolbar editor and moves buttons by hand | Vivaldi |
| `vivaldi.prefs` | Read only: `get` and `onChanged`; no method writes | `src/core/browser/BrowserPrefs.ts` |
| `vivaldi.prefs` in the payload | Passed to `BrowserPrefs` as `PrefsApi`, which declares `get` and `onChanged` only; Vivaldi's `set` takes one object, `{path, value}` | `src/core/boot/VivArcDi.ts` `#prefsApi` |
| Sidebar look in the tab bar | Hides `.button-toolbar.newtab`, flexible spacers, and a `.tabbar-nested-buttons` row with nothing else in it | `src/styles/sidebar-look.scss` lines 37-43 |
| Toolbar lists | Not read or written by any module | none |
| Other buttons in the lists | On a real Vivaldi 8.3 the address bar sits in the tab bar toolbars (`vivaldi.address_bar.visible` is false) and the lists hold `AddressField`, `Extensions`, `UpdateButton` and more | Vivaldi |

### After

#### Measured

Facts measured on a lab profile (Vivaldi 8.3.4191.47, 2026-11-28), stated as observed, not as rules:

- `vivaldi.prefs.set({path, value})` is the only accepted signature; it is synchronous and takes no
  callback.
- `onChanged(path, {store, value, defaultValue})` fires once, 0.8 ms after the set. The interface
  settles in under 150 ms, without a reload.
- An empty list is accepted and read back as `[]`. With an empty `tabbar_before`, a 6 px strip remains
  above the tab strip, and so it does with a single `Spacer`: the `Spacer` has no visible effect
  against an empty list.
- The preferences file on disk is updated in 1 to 2 s.
- The value keeps `store` `"user"` after the defaults are written back, and no API resets it to
  `"default"`. Still water without a backup therefore writes the default values.
- Each toolbar is a flex column. `WorkspaceButton` and `NewTab` are full-width rows. `TabsTrash`,
  `SyncedTabs`, `TabButton`, `Spacer` and `FlexibleSpacer` are grouped in a horizontal
  `.tabbar-nested-buttons`; a large button breaks the group; a flexible spacer alone is vertical, and
  inside a group it is horizontal.
- With `AddressField` in the tab bar lists, `Back`, `Forward` and `Reload` placed in
  `vivaldi.toolbars.tabbar_before` render (30x30, `display: flex`) in one `.tabbar-nested-buttons` row
  (flex row, centered, 348x37, same y), and `AddressField` stays on its own full-width row (about
  348x30) just below. The order variants all render: buttons first, a `Spacer` inside the group,
  buttons after `AddressField` (the row then sits below it), or the buttons in `tabbar_after`.
- `vivaldi.address_bar.visible` (boolean, default true) controls the native bar. With it false the
  native `navigation` toolbar is `display: none` and the tab bar's `AddressField` is visible; with it
  true there are two sets of the buttons and two address fields, which is why nothing is added when
  `AddressField` is not in the tab bar lists. `vivaldi.address_bar.position` exists, untested.
- A click on the tab bar's Back and Forward goes back and forth in a tab with history.
- Not proven: right alignment of the group through a leading `FlexibleSpacer` (without the marker it is centered), widths other than 348 px, and the
  enabled state of Forward right after Back.
- Not proven: persistence across a restart (the harness deletes the lab profile), see AC-21.

**Layouts.** A new module, `toolbar-waves`, writes one preset into the two lists. Three waves have fixed lists; the fourth, Still water, writes back the user's own. The button ids come
from Vivaldi's bundle: `WorkspaceButton`, `NewTab`, `SyncedTabs`, `TabsTrash`, `TabButton`, `Spacer`,
`FlexibleSpacer`, `PanelWidthSpacer`, `Divider`.

| Wave | `tabbar_before` | `tabbar_after` |
|---|---|---|
| Still water | the stored backup, else `WorkspaceButton` | the stored backup, else `NewTab`, `FlexibleSpacer`, `TabButton` |
| Ripple | `WorkspaceButton`, `FlexibleSpacer`, `TabsTrash`, `TabButton` | empty |
| Swell | `WorkspaceButton`, `FlexibleSpacer`, `SyncedTabs` | `FlexibleSpacer`, `TabsTrash`, `FlexibleSpacer`, `NewTab` |
| Breaking wave | `Spacer` | `FlexibleSpacer`, `WorkspaceButton`, `FlexibleSpacer`, `NewTab` |

Vivaldi's defaults are `["WorkspaceButton"]` for `tabbar_before` and `["NewTab", "FlexibleSpacer",
"TabButton"]` for `tabbar_after`.

`NewTab` is in every preset except Ripple, the minimal one for tabs, which drops the button because
the "+ New Tab" row of 028 stays. Still water writes the user's lists, which may have no `NewTab`.

**Layout buttons and the others.** A wave manages only the layout buttons: `WorkspaceButton`, `NewTab`,
`SyncedTabs`, `TabsTrash`, `TabButton`, `Spacer`, `FlexibleSpacer`, `PanelWidthSpacer`, `Divider`. Every
other button in the user's lists (`AddressField`, `Extensions`, `UpdateButton`, `Back`, `Forward`,
`Reload`, `PanelToggle`, extension buttons) is kept in the list where it was, in its relative order,
after the wave's own buttons of that list. The first version wrote fixed lists and, on a real profile,
made the address bar disappear in every wave. The table above gives the layout part; the written lists
are that part plus the user's other buttons, except `Extensions`. Tore decided (2026-11-28) that the
three waves drop the `Extensions` button (the row of extension icons and the puzzle): it is a personal
customization, as the Arc sidebar has none. The backup keeps it and Still water restores it, and the
extensions stay reachable through Vivaldi's menu and `vivaldi://extensions`. The previews of 075 show
only the layout buttons.

**Back, Forward and Reload.** When the address bar lives in the tab bar (`AddressField` is in one of the
user's lists, as on Tore's Vivaldi 8.3 where `vivaldi.address_bar.visible` is false), Vivaldi's native
`navigation` toolbar is hidden and nothing shows the three navigation buttons. Arc keeps them in one row
above the address pill, at the right of the row. The three waves therefore add `Back`, `Forward` and
`Reload` as a group directly before `AddressField`, preceded by a `FlexibleSpacer` so that the group is
right-aligned (expected, not proven), in the list that holds it, unless the user's lists already have them. Without
`AddressField` in the tab bar lists (Vivaldi's default) nothing is added, because the native toolbar
shows them and they would appear twice. Still water never adds them. Measured: Vivaldi draws them as one centered row of three buttons above the address field row
(see [Measured](#measured)); right alignment through a leading `FlexibleSpacer` is expected and not yet measured; other widths are not proven.

**Service and data.** This module draws no control. It exposes the four waves as data (id, English
name, Italian name, icon, preview) and a service with three calls: read the current wave, choose a
wave, and tell when the current wave changes. The cards, their preview, the check mark on the chosen
one and where the page is reached are specified in [075](../075-settings-page/spec.md), which calls this
service; 074 depends on it only for the page. Without a page, the `config.json` option `wave` gives the
initial wave.

**Icons.** Four inline SVG icons drawn in the payload, 16 px grid, stroke only, colored with
`currentColor` so they follow the theme:

| Wave | Drawing |
|---|---|
| Still water | two calm flat horizontal lines |
| Ripple | two low sine lines, one above the other |
| Swell | one rounded swell with a small curl at the crest |
| Breaking wave | a tall wave with a curling crest and a foam dot |

Tore approved the four icons on 2026-11-28.

**Memory.** Before a write over lists that are not a preset's, the module stores the user's current pair of lists in the module
storage, with the chosen wave. **Still water** writes the stored lists back and is itself the chosen wave; there is no separate back button. Without a backup it writes Vivaldi's defaults over the lists of a preset, and leaves any other lists as they are (FR-23).

**Following.** The module listens to both preferences. When they stop matching the chosen preset
because the user edited them, the module drops the choice, keeps the stored backup, and writes
nothing.

**Interaction with the sidebar look.** `sidebar-look.scss` (lines 37-43) hides `.button-toolbar.newtab`
and `.button-toolbar.toolbar-spacer-flexible` in the tab bar, and hides a `.tabbar-nested-buttons` row
that holds no button other than spacers. Both defeat Swell and Breaking wave, whose layouts are made of
`NewTab` and flexible spacers. Decided (Tore, 2026-11-28): before any wave is chosen the hiding stays,
so nothing changes. While a wave is active, including Still water, nothing in the tab bar hides
`NewTab` or the flexible spacers, and the nested row is not hidden; the other look rules of
[028](../028-arc-sidebar-look/spec.md) stay. 028 FR-6 draws its own "+ New Tab" row, so with Swell or
Breaking wave the tab bar shows both the row and the button. 028 needs a revision note.

## Requirements

### Functional

- **FR-1.** The module reads both lists through `vivaldi.prefs.get` at start and on every change
  announced by `onChanged`.
- **FR-2.** `BrowserPrefs` gains a `set(key, value)` that calls `vivaldi.prefs.set({path, value})`, the
  only signature Vivaldi accepts, and returns once the call is made (the call is synchronous and has
  no callback); it throws only to report that the preferences or their `set` are unavailable, and
  it stays the only place that touches `vivaldi.prefs`. `WaveController.choose` catches that error and
  fails with the readable message of AC-24, so `choose` itself never throws.
- **FR-3.** Choosing a wave writes its two lists of the table in [After](#after), composed with the
  user's other buttons by FR-14, `before` first.
- **FR-4.** When no wave is chosen, or Still water is, and a preset wave is chosen, the module stores
  the current lists as the backup first. It never overwrites a backup while Ripple, Swell or Breaking
  wave is chosen.
- **FR-5.** The choice is stored, so that the page shows the same wave after a restart.
- **FR-6.** Choosing **Still water** writes the backup lists and stores Still water as the chosen
  wave; when there is no backup and the lists equal a preset it writes Vivaldi's default values. FR-21 and
  FR-23 say when it writes nothing.
- **FR-7.** When either list changes and the pair no longer equals the chosen preset, the module clears
  the choice and keeps the backup. It never writes in response to a change.
- **FR-8.** When the user's lists differ from every preset and from Vivaldi's defaults, a choice needs
  a confirmation (Q-2).
- **FR-9.** When `vivaldi.prefs` has no `set`, or a list is missing, the module does not start, and the
  boot logs one warning (Q-4).
- **FR-10.** The module exposes the four waves as data and a service to read, choose and follow the
  current wave, for the page of [075](../075-settings-page/spec.md); it builds no visible control.
- **FR-11.** The module keeps `privateWindows = 'never'`: it stores the backup and the choice, and the
  lists are profile-wide.
- **FR-12.** While a wave is active, `sidebar-look.scss` does not hide `.button-toolbar.newtab`, the
  flexible spacers or the `.tabbar-nested-buttons` row in the tab bar; the module marks the document
  so that the style can tell; with no wave chosen the hiding stays (Q-6, Q-9).
- **FR-14.** Choosing Ripple, Swell or Breaking wave writes, for each list, the wave's layout buttons
  followed by the buttons of that list in the user's current lists that are not layout buttons, in
  their order, except `Extensions`, which is dropped (FR-19). Still water writes the backup unchanged (FR-6).
- **FR-15.** The address bar is never lost: when `AddressField` is in one of the user's current
  lists, it is in one of the written lists. If the pair to write would lack it, `choose` writes
  nothing and fails with a readable message (AC-24).
- **FR-16.** The backup of FR-4 stores the user's full lists, and Still water restores them exactly.
  Recognizing the current wave (FR-7, FR-8, AC-2) compares only the layout buttons of each list, so
  lists with other buttons still count as that wave.
- **FR-17.** For Ripple, Swell and Breaking wave, when `AddressField` is in the user's lists, each of
  `Back`, `Forward`, `Reload` that is in neither list is inserted, in that order, directly before
  `AddressField` in the list that holds it. Any of them already in the user's lists stays where the
  user put it and is not duplicated.
- **FR-18.** When `AddressField` is in neither of the user's lists, the three buttons are not added.
  Still water writes the backup unchanged and never adds them.
- **FR-19.** The three preset waves drop `Extensions` from the lists they write. The backup of FR-4
  keeps it and Still water restores it.
- **FR-20.** When the composer creates the navigation group of FR-17, it puts a `FlexibleSpacer`
  directly before `Back`, so that the horizontal group is right-aligned; it adds none when a
  `FlexibleSpacer` is already adjacent before the group.
- **FR-13. While a wave is chosen, `body` carries `data-vivarcdi-wave` with the wave's id
  (`still-water`, `ripple`, `swell`, `breaking-wave`); with no wave chosen the attribute is absent.
  Spec [076](../076-compact-breaking-wave/spec.md) and the sidebar look read it.

### Non-functional

- **NFR-1.** Button ids are named once, in one table beside the module, not scattered in code.
- **NFR-2.** Stored values follow the versioned storage of [037](../037-versioned-storage/spec.md).
- **NFR-3.** With the module disabled, nothing changes in Vivaldi and nothing is written.
- **NFR-4.** The module reads only; it does not write while it starts.
- **NFR-5.** Ships on a `features/` branch with a minor version change.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). `auto` names a test, `live` a scenario of
[046](../046-live-verification/spec.md), `manual` a step Tore performs.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE preference service SHALL write a value through `vivaldi.prefs.set({path, value})`, a synchronous call with no callback | auto: `writes a preference through the api` |
| AC-2 | WHEN the module starts, THE module SHALL read both lists and show the wave they equal, or none | auto: `shows the wave the lists already equal` |
| AC-3 | WHEN the user chooses a wave, THE module SHALL write that wave's two lists | auto: `writes the lists of the chosen wave` |
| AC-4 | WHEN the user chooses a wave while none is chosen, THE module SHALL store the current lists first | auto: `stores the user's lists before the first write` |
| AC-5 | WHILE Ripple, Swell or Breaking wave is chosen, THE module SHALL keep the stored backup unchanged when another wave is chosen | auto: `keeps the first backup when waves change` |
| AC-6 | WHEN the user chooses Still water, THE module SHALL write the backup and store Still water as the chosen wave | auto: `still water writes the stored lists` |
| AC-7 | IF there is no backup and the lists equal a preset, THEN Still water SHALL write Vivaldi's default values | auto: `still water writes the defaults without a backup` |
| AC-8 | WHEN the user edits a list so that the pair no longer equals the chosen preset, THE module SHALL clear the choice, keep the backup and write nothing | auto: `drops the choice after a manual edit` |
| AC-9 | WHEN the lists differ from every preset and from the defaults, THE module SHALL ask for a confirmation before the first write | auto: `asks before replacing custom lists` |
| AC-10 | IF `vivaldi.prefs.set` or a list is missing, THEN THE module SHALL not start and SHALL log one warning | auto: `does not start without writable toolbar lists` |
| AC-11 | THE module SHALL NOT start in a private window | auto: `stays out of private windows` |
| AC-12 | THE module SHALL expose the four waves as data, with English and Italian names, and a service to read, choose and follow the current wave | auto: `exposes the four waves and a service to choose one` |
| AC-13 | THE four icons SHALL be inline SVG colored by `currentColor` | auto: `draws the four wave icons with currentColor` |
| AC-14 | WHILE a wave is active, THE sidebar look SHALL NOT hide `NewTab`, flexible spacers or the nested buttons row in the tab bar | auto: `lets an active wave keep the new-tab button, spacers and nested row` |
| AC-15 | WHEN the user chooses the Ripple wave through the service, THE lists SHALL be written, THE body SHALL carry the marker and THE tab bar SHALL show `WorkspaceButton` as a full-width row and `TabsTrash` and `TabButton` in one `.tabbar-nested-buttons` group in `.toolbar-tabbar-before`, and no visible button in `.toolbar-tabbar-after` | live: `the ripple wave puts the buttons above the strip` |
| AC-16 | WHEN the user chooses the Swell wave through the service, THE lists SHALL be written, THE body SHALL carry the marker and THE tab bar SHALL show `WorkspaceButton` as a row and `SyncedTabs` in a group in `.toolbar-tabbar-before`, and `TabsTrash` in a group followed by `NewTab` as a full-width row in `.toolbar-tabbar-after` | live: `the swell wave splits the buttons around the strip` |
| AC-17 | WHEN the user chooses the Breaking wave through the service, THE lists SHALL be written, THE body SHALL carry the marker and THE tab bar SHALL show no visible button in `.toolbar-tabbar-before`, and in `.toolbar-tabbar-after` `WorkspaceButton` and `NewTab`, in that order, and no `TabsTrash`; WHERE 076's compact form applies (the archive footer, `WorkspaceButton` and `NewTab` all present), THE row shape SHALL be 076's and this criterion SHALL NOT test it | live: `the breaking wave puts every button below the strip` |
| AC-18 | WHEN the lists are written in a lab Vivaldi, THE interface SHALL update without a reload, `onChanged` SHALL fire once per list, and the preference SHALL hold the written lists, an empty one as `[]`, when read again | live: `a written toolbar list shows without a reload` |
| AC-19 | WHEN Still water runs after a wave, THE lab tab bar SHALL show the lists as before the first wave, or Vivaldi's default values without a backup | live: `still water restores the toolbar` |
| AC-20 | WHEN Tore looks at the four icons in the light and dark themes on macOS and Debian, THE icons SHALL be legible and told apart | manual |
| AC-21 | WHEN Tore restarts Vivaldi on his own profile after choosing a wave, THE tab bar SHALL keep the lists of that wave and THE page SHALL show the same wave | manual |
| AC-22 | WHILE a wave is chosen, THE body SHALL carry `data-vivarcdi-wave` with its id, and WHILE none is chosen THE attribute SHALL be absent | auto: `marks the body with the chosen wave` |
| AC-23 | THE wave data SHALL carry `id`, `name`, `italianName`, `icon` and a `preview` with the rows above (`before`) and below (`after`) the tab strip, which follows the measured structure, and SHALL survive `JSON.stringify` and `JSON.parse` unchanged | auto: `serves the waves with a JSON-safe preview` |
| AC-24 | IF choosing a wave fails, THEN THE service SHALL reject with an error whose `message` is readable text | auto: `reports a failed choice with a readable message` |
| AC-25 | THE four wave strategies SHALL each give the lists of their row in the table of After, Still water the backup else Vivaldi's defaults | auto: `each wave gives the lists of its table` |
| AC-26 | THE wave factory SHALL build the four waves by id and return them in the order Still water, Ripple, Swell, Breaking wave | auto: `builds the four waves in order` |
| AC-27 | THE controller SHALL choose any wave the factory returns without a case for its id | auto: `chooses a wave it has no special case for` |
| AC-28 | WHEN a preset wave is chosen, THE written lists SHALL keep every button that is not a layout button, except `Extensions`, in the list where it was, in its order, after the wave's own buttons | auto: `keeps the buttons the wave does not manage` |
| AC-29 | WHEN `AddressField` is in the user's lists, THE written lists SHALL contain it for every wave | auto: `keeps the address field when it is in the user lists` |
| AC-30 | IF the pair to write would lack `AddressField` that the user's lists have, THEN `choose` SHALL write nothing and fail with a readable message | auto: `refuses a pair without the address field` |
| AC-31 | WHEN the lists hold a wave's layout buttons plus other buttons, THE module SHALL recognize that wave | auto: `recognizes a wave among core buttons` |
| AC-32 | WHEN the user's lists hold `AddressField` and `Extensions` and each wave is chosen through the service, THE address field SHALL stay visible and in the lists, and Still water SHALL restore the lists | live: `a wave keeps the address field of the tab bar` |
| AC-33 | WHEN a preset wave is chosen and `AddressField` is in the user's lists, THE written list holding it SHALL have `Back`, `Forward` and `Reload` directly before it | auto: `adds back forward and reload before the address field` |
| AC-34 | WHEN the user's lists already hold any of `Back`, `Forward` or `Reload`, THE written lists SHALL NOT duplicate them and SHALL keep them where the user put them | auto: `does not duplicate the navigation buttons` |
| AC-35 | WHEN `AddressField` is in neither of the user's lists, or Still water is chosen, THE module SHALL add none of the three buttons | auto: `adds nothing when the address bar is not in the tab bar` |
| AC-36 | WHEN the user's lists hold `AddressField` and each preset wave is chosen through the service, THE lab tab bar SHALL list `Back`, `Forward` and `Reload` before `AddressField` with a `FlexibleSpacer` before them, show them as one `.tabbar-nested-buttons` group above the address field row, right-aligned in it (expected, not yet measured), and a click on Back and Forward SHALL go back and forth in a tab with history | live: `a wave shows back forward and reload above the address field` |
| AC-37 | WHEN a preset wave is chosen and the user's lists hold `Extensions`, THE written lists SHALL NOT contain it, and Still water SHALL restore it from the backup | auto: `drops the extensions button` |
| AC-38 | WHEN the composer creates the navigation group, THE written list SHALL have a `FlexibleSpacer` directly before `Back` | auto: `puts a flexible spacer before the navigation group` |
| AC-39 | IF a `FlexibleSpacer` is already adjacent before the navigation group, THEN THE composer SHALL NOT add a second one | auto: `does not add a second spacer before the navigation group` |

AC-18 was measured to hold (see [Measured](#measured)); it stays as a regression scenario (Q-5). The
design of the icons is approved, so AC-20 is about legibility on macOS and Debian only. The four
icons are not shown anywhere Tore can see until the settings page of [075](../075-toolbar-waves-page/spec.md)
exists, so AC-20 is checked in the manual checklist of 075. AC-21 was verified by Tore on macOS on
2026-11-28. AC-21 is a `manual` criterion because the lab harness deletes its profile; a harness that keeps the profile
across a restart would be a follow-up to spec 046 and could replace it. A sync of the lists from
another computer is not checked.

## Amendment of 2026-12-27: Still water chosen again

Still water leaves the lists to the user, so the user can edit them while it is chosen. FR-6 made a new choice of
Still water write the backup, which was taken before the first wave: the later edits were lost, and nothing kept a
copy of them although the confirmation says so. Found on 2026-12-26, while looking for the reason of a failed live
check ([#689](https://github.com/valsar6/VivArcDi/pull/689)).

### Requirements

- **FR-21.** WHILE Still water is the chosen wave, choosing it again SHALL write no list and SHALL change neither the
  backup nor the choice. FR-6 applies when another wave, or none, is chosen.
- **FR-4, unchanged,** was not met in one case: when the user edited the lists and then put back the ones the module
  had written, the module still held the edited ones and stored those as the backup (lab run
  [52031883542](https://github.com/valsar6/VivArcDi/actions/runs/52031883542)). AC-44 covers it.
- **FR-22.** A choice of the wave that is already chosen SHALL need no confirmation, in the popover of
  [085](../085-settings-button/spec.md) and in the page of [075](../075-settings-page/spec.md), because it replaces
  nothing.
- **FR-23.** WHEN no wave is chosen, there is no backup and the lists equal no preset, choosing Still water SHALL write
  no list and SHALL store Still water as the chosen wave. Before, it wrote Vivaldi's defaults and kept no copy of the
  user's buttons.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-40 | WHILE Still water is chosen and the user has edited the lists, WHEN Still water is chosen again, THE module SHALL write nothing, and the next preset wave SHALL store the edited lists as the backup | auto: `choosing still water again keeps the buttons edited after it` |
| AC-41 | WHEN the user chooses the current wave in the popover, THE popover SHALL close without asking | auto: `the popover does not ask when the current wave is chosen again` |
| AC-42 | WHEN the user chooses the current wave on the page, THE page SHALL NOT ask for a confirmation | auto: `the page does not ask when the current wave is chosen again` |
| AC-43 | WHEN a script edits the lists after Still water and chooses Still water again, THE lab SHALL keep the edited lists | live: `still water chosen again keeps the edited buttons` |
| AC-44 | WHEN the user edits the lists, puts back the ones the module had written and then chooses a preset wave, THE module SHALL store the lists as they are now | auto: `the backup holds the current lists after an edit is undone` |
| AC-45 | IF there is no backup and the lists equal no preset, WHEN Still water is chosen first, THE module SHALL write nothing and store the choice, and the next preset wave SHALL store the lists as the backup | auto: `still water chosen first leaves the user's own buttons` |

## Second amendment of 2026-12-27: Still water says what it loses

Approved by Tore, 2026-12-27 (in chat), with the recommended answers to Q-10 to Q-12.

Still water is the way back: it writes the lists stored before the first wave, or Vivaldi's defaults (FR-6, FR-16).
What the user changed after choosing a wave is in neither, so it is lost. The confirmation of FR-8 does not say so: it
promises a copy that nobody keeps, or it does not appear at all.

### Measured

A temporary unit test on the code of 0.114.5, with fake preferences and not a real Vivaldi. Cases A to F and I start from
custom lists with Ripple chosen on them; G and H start with no stored lists.

| Case | What the user does before choosing Still water | Asked today | What happens to the lists |
|---|---|---|---|
| A | Edits a layout button | Yes, with "VivArcDi keeps a copy" | The edit is lost and no copy is kept |
| B | Adds a button that waves do not arrange | No | The button is lost; the wave still counts as chosen (FR-16) |
| C | Adds the same button, then chooses Swell instead of Still water | No | The button stays (FR-14) |
| D | Edits a layout button, chooses Swell, then Still water | Yes, before Swell | The edited lists come back; the ones from before the first wave are gone (FR-4) |
| F | Puts Vivaldi's default layout back by hand | No | The lists from before the first wave come back, the edit is lost |
| G | Starts with the lists of Ripple and one more button | No | Vivaldi's defaults are written, the button is lost |
| H | Has custom lists and chooses Still water first | Yes, with "Choosing a wave replaces them" | Nothing is written (FR-23) |
| I | Puts the lists from before the first wave back by hand | Yes, with the same text | The same lists are written again |

### Behavior

Still water keeps writing the same lists as today, and no list or copy is added. Only the question before it changes:
it appears when edits would be lost, says so, and stays away when there is nothing to lose. C and D stay as they are:
in D the stored lists are the user's latest ones, which is what FR-4 asks.

Keeping the edits in Still water was considered and left out: the lists from before the first wave would then have no
way back.

### Requirements

- **FR-24.** Choosing Still water **loses edits** when the lists it would write differ from the current ones, and one of
  these holds:
  - no wave is chosen, the lists equal no preset and there is a backup, so the user edited the lists after a wave
    (A, F); an edit that the user undid is not one;
  - the current lists hold a button that is not in the lists to write and that waves do not put there (B, G). Waves put
    there the layout buttons and, when `AddressField` is in the lists, `Back`, `Forward` and `Reload` (FR-17).

  A choice that FR-15 refuses, because the address field would be lost, writes nothing and so loses nothing: it is
  refused at once, without a question.
- **FR-25.** WHEN choosing Still water loses edits, the choice SHALL need a confirmation, with a text that says the
  edits are lost and promises no copy (Q-10). Without the confirmation, `choose` writes nothing and fails with a
  readable message, as in FR-8.
- **FR-26.** WHEN choosing Still water loses no edits, the choice SHALL need no confirmation (H, I; Q-11). For Still
  water, FR-24 to FR-26 replace FR-8.
- **FR-27.** For Ripple, Swell and Breaking wave the confirmation of FR-8 and its text SHALL stay as they are: there
  the copy is kept (FR-4). The popover of [085](../085-settings-button/spec.md) and the page of
  [075](../075-settings-page/spec.md) SHALL show the text that belongs to the chosen wave.

FR-21 and FR-22 stay: Still water chosen while it is chosen writes nothing and asks nothing.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-46 | WHEN the user edits a layout button after a preset wave and chooses Still water, THE module SHALL need a confirmation that says the edits are lost, also when the edited lists equal Vivaldi's defaults | auto: `still water asks before it loses an edit made after a wave` |
| AC-47 | WHEN the user adds a button that waves do not arrange while a preset wave is chosen and chooses Still water, THE module SHALL need the same confirmation, with and without a backup | auto: `still water asks before it loses an added button` |
| AC-48 | IF a needed confirmation is missing, THEN THE module SHALL write no list, change neither the backup nor the choice, and fail with a readable message | auto: `still water writes nothing without the confirmation it needs` |
| AC-49 | WHEN the lists hold only the buttons that a preset wave wrote, `Back`, `Forward` and `Reload` before `AddressField` included, THE module SHALL need no confirmation for Still water | auto: `still water does not ask after a wave the user left alone` |
| AC-50 | WHEN Still water would leave the lists as they are, because it is chosen first (FR-23) or because the user put the stored lists back, THE module SHALL need no confirmation | auto: `still water does not ask when it changes nothing` |
| AC-51 | WHEN the user chooses a preset wave over lists that match no wave, THE module SHALL need the confirmation of FR-8 and store the lists as the backup, as before | auto: `a preset wave still asks and keeps a copy` |
| AC-52 | WHEN the user picks Still water in the popover and edits would be lost, THE popover SHALL show the text of FR-25, and for a preset wave the text of FR-8 | auto: `the popover says when still water loses edits` |
| AC-53 | WHEN the user picks Still water on the page and edits would be lost, THE page SHALL show the text of FR-25, and for a preset wave the text of FR-8 | auto: `the page says when still water loses edits` |
| AC-54 | WHEN a script chooses Ripple, adds a button that waves do not arrange and picks Still water in the popover, THE lab SHALL show the text of FR-25 and keep the lists, and SHALL restore the stored lists only after a click on the confirmation | live: `still water asks before it loses an added button` |

### Open questions of this amendment

- [x] **Q-10. The text.** Answered (Tore, 2026-12-27): as recommended,
  `Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.`, with the same button,
  `Replace my buttons`. It names no wave, because the popover shows the Italian names and the page the English ones, and
  it is true also without stored lists (G).
- [x] **Q-11. No question when nothing is lost.** Answered (Tore, 2026-12-27): as recommended. Before, H and I asked and
  spoke of a replacement that does not happen; now they do not ask (FR-26, AC-50).
- [x] **Q-12. Buttons moved or removed.** Answered (Tore, 2026-12-27): as recommended. While a preset wave is chosen,
  the user can also move or remove a button that waves do not arrange. Still water then puts it back where it was, and
  does not ask, because no button is lost; only its removal or its new place is.

See the [design](design.md#still-water-says-what-it-loses) and tasks T28 to T32.

## Verification plan

Tore wants the work test-first. Before any module code, each `live:` scenario is written and run red
on a lab profile, then turns green with the code. Already measured by a spike (see
[Measured](#measured)), so the scenarios only keep them true:

1. A list written with `vivaldi.prefs.set` updates both toolbars without a reload (AC-18).
2. An empty list is accepted and read back as `[]`; a single `Spacer` and an empty list leave the same
   6 px strip (AC-18).
3. `onChanged` fires once per list after a write (AC-18).

To prove first, as red tests:

4. Choosing each wave through the service writes the lists and the marker, and the order of the buttons
   and the rows against the group match AC-15 to AC-17. Raw list writes never set the marker, so the
   scenarios do not use them; AC-18 does, on purpose, because it measures Vivaldi.
5. `onChanged` fires after a manual edit of the toolbar, so that AC-8 can be built.
6. With `sidebar-look` on, `NewTab`, the flexible spacers and the nested row are visible while a wave
   is chosen, and still hidden before one is chosen (AC-14).
7. Still water writes back the lists stored before the first wave, and the default values without a
   backup (AC-19).
8. With lists that hold `AddressField` and `Extensions` before and `UpdateButton` after, each wave
   keeps them, in the toolbar where they were (AC-28, AC-29, AC-32). Not measured yet: how Vivaldi lays
   out `AddressField` next to a wave's group in a vertical toolbar; the scenario records it.
9. With `AddressField` in the lists, `Back`, `Forward` and `Reload` form one group above the address row and work (AC-33, AC-36),
   as measured; right alignment through a leading `FlexibleSpacer` is expected and not yet measured (AC-36, AC-38), and widths other than 348 px stay unproven.
10. A restart keeps the lists and the chosen wave (AC-21, manual).

## Out of scope

- The Downloads panel bar, the address bar toolbar and the translation banner.
- The Spaces dots switcher.
- The "VivArcDi Settings" page, its cards and its other sections (themes, features, troubleshooting):
  [075](../075-settings-page/spec.md).
- The compact form of Breaking wave, Arc's single row of three icons (archive left, workspace center,
  new tab right): [076](../076-compact-breaking-wave/spec.md). The lists of this spec do not draw it.
- Buttons other than the nine ids above, and user-defined layouts.
- Moving the user's other buttons between toolbars, or changing their order; a wave replaces only the
  layout buttons.
- Reacting to the sync of the lists from another computer, other than FR-7.

## Open questions

- [x] **Q-1. Where does the control live?** Answered (Tore, 2026-11-28, revised): not in the tab bar.
  It lives in a "VivArcDi Settings" page inside Vivaldi, styled like Vivaldi's own settings: cards with
  a preview, the name below and a check mark on the chosen one. That page is spec
  [075](../075-settings-page/spec.md); 074 owns the wave logic and the contents of the cards. The
  `config.json` option for the initial wave stays.
- [x] **Q-2. A write over the user's lists.** Answered (Tore, 2026-11-28): allowed after one
  confirmation, with the backup of FR-4. The way back is a fourth wave, Still water (Specchio
  d'acqua), which writes the backup and leaves customization to the user; it replaces the separate
  back button.
- [x] **Q-3. Empty `tabbar_before` for the Breaking wave.** Answered (Tore, 2026-11-28): keep a
  single `Spacer` ("uno spacer è gradito"). The spike found it has no visible effect against an empty
  list (both leave a 6 px strip); it stays as Tore's choice, not for the look.
- [x] **Q-4. Vivaldi without these preferences.** Answered (Tore, 2026-11-28): as recommended; the
  module does not start and logs one warning (FR-9), and the wave section of the 075 page is absent.
- [x] **Q-5. Writes that persist without updating the UI.** Answered (Tore, 2026-11-28): as
  recommended. If AC-18 fails, stop and write a new draft that drives Vivaldi's own toolbar editor, as
  055 did for the web panel form.
- [x] **Q-6. The sidebar look rules.** Answered (Tore, 2026-11-28): `NewTab` and the flexible spacers
  must be present, so the earlier idea to keep hiding them was rejected. While a wave is active
  (Still water included), `sidebar-look.scss` stops hiding `.button-toolbar.newtab`, the flexible
  spacers and the nested buttons row, through a mark on the document set by `toolbar-waves`; its other
  look rules stay. 028 needs a revision note (a "Refined by" line and FR-6 text about the two new-tab
  entries), written with the design.
- [x] **Q-7. Module id and name.** Answered (Tore, 2026-11-28): id `toolbar-waves`, name "Toolbar
  waves".
- [x] **Q-8. Interplay with the compact tab bar.** Answered (Tore, 2026-11-28): as recommended; the
  compact bar of [032](../032-compact-tab-bar/spec.md) keeps its own rules and the live scenarios run
  with it off.
- [x] **Q-9. Before any wave is chosen.** Answered (Tore, 2026-11-28): the 028 hiding stays until a
  wave is chosen. With a wave active, Swell and Breaking wave show both the "+ New Tab" row and the
  `NewTab` button. `NewTab` is in every preset except Ripple (minimal, the row stays) and may be
  removed in Still water.

## References

- Probe and spike of 2026-11-28 on a throwaway lab profile, Vivaldi 8.3.4191.47, with `npm run live`.
- [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md): the icon-bar look (Draft, in progress).
- [Toolbar waves mockups](https://claude.ai/artifact/1GZq7xVP3D6H8MKnRmXyuG).
- [028 Arc sidebar look](../028-arc-sidebar-look/spec.md), [032 Compact tab bar](../032-compact-tab-bar/spec.md),
  [036 Module options](../036-module-options/spec.md), [037 Versioned storage](../037-versioned-storage/spec.md).
- [075 Settings page](../075-settings-page/spec.md): the page that shows the wave cards (Draft, in
  progress).
- [055 Tile web panel](../055-tile-web-panel/spec.md), question 1: a preference write that did not reach
  the interface.
- [059 Arc pinned tabs](../059-pinned-tabs-arc/spec.md) and [060 Clear bar](../060-clear-bar-and-pinned-unload/spec.md):
  the Arc footer this layout sits beside.
