# 104 Reader Mode first in the address pill

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Amends | [078](../078-url-pill-actions/spec.md): Expected behavior and FR-1, the native Reader Mode button comes before the VivArcDi group; FR-5, the native page buttons of the tab-bar field are no longer all hidden. |
| Relates to | [119 Clear icons in the address bar](../119-address-bar-icons/spec.md) (Approved): its Translate part moved there on 2026-12-28 (Tore, in chat, Q-2); Reader Mode stays here. [096](../096-site-controls-panel/spec.md): the panel and `NativePageButtons`. |
| Builds on | [074](../074-toolbar-waves/spec.md): the address field in the tab bar. [096](../096-site-controls-panel/spec.md): the panel and `NativePageButtons`. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Tore decided on 2026-12-10, in chat, with two screenshots of the lab: in the address pill of the sidebar
tab bar, the first icon is Vivaldi's native Reader Mode button, visible at rest with no hover, then the
buttons VivArcDi draws (pinned extension shortcuts, Copy link, Site controls). When the tab bar is
narrow, Reader Mode stays visible and first; Copy link, Site controls and the extension shortcuts keep
the behavior of [080](../080-address-popups-escape-sidebar/spec.md). Today the module hides Vivaldi's
page buttons of that field; this spec keeps Reader Mode and puts it first.

The Translate part of the previous draft moved to [119](../119-address-bar-icons/spec.md) on 2026-12-28
(Tore, in chat, Q-2): 119 draws VivArcDi's own Translate button, first in the VivArcDi group and after
Reader Mode when both are offered. The two specs together show Reader Mode, Translate, the extension
shortcuts, Copy link and Site controls. The Translate row of the site controls panel and the hiding of
Vivaldi's Translate item also belong to 119.

## What was measured

- The CI artifacts of run 48595997523, stable 8.3.4191.57 and snapshot 8.4.4254.33, capture
  `window.html` on the start page: the field has the left `.toolbar-insideinput` with `SiteInfoButton`
  only and the right one empty. A start page offers no page button, so its class can not be read from
  these captures.
- The Reader View item is a `button-toolbar` with no UUID, a shape it shares with the Feed item
  ([096 design](../096-site-controls-panel/design.md) line 524). No attribute that tells the two apart is
  recorded; Q-3.
- Today the module hides the named `.create-qr-code` and `.PwaInstallButton`, and Vivaldi's Translate
  item ([096 FR-4](../096-site-controls-panel/spec.md)); 119 keeps its hiding and makes it take no room.
  Reader Mode is left as Vivaldi draws it, and this spec makes it visible at rest and first.
- The narrow bar is `#tabs-tabbar-container.narrow` (`src/styles/_vivaldi.scss` line 7). Its rules
  center the group, hide Copy link and the extension shortcuts, and leave Site controls visible
  (`src/styles/address-actions.scss` lines 88-108). 080 FR-7 and AC-11 stay as they are.
- The screenshot of the narrow-bar scenario in the snapshot artifact
  (`address-buttons-open-their-popup-with-a-narrow-bar.png`) shows the window after the scenario
  restored the field to the main bar; the pill is not in the capture. The narrow rendering is read from
  the stylesheet, not from a screenshot.

## User stories

- **US-1.** As a reader, I want Reader Mode as the first icon of the address pill, so that I open the
  article view without hunting for it.
- **US-2.** As a user with a narrow sidebar, I want Reader Mode to stay with Site controls and the other
  buttons to make room, so that the field never changes under my pointer.

## Expected behavior

The right end of the address field of the tab bar shows Vivaldi's Reader Mode page button first, always
visible at rest whenever Vivaldi offers it for the page and with no hover needed, then the buttons of
[078](../078-url-pill-actions/spec.md) and [096](../096-site-controls-panel/spec.md), with the
Translate button of [119](../119-address-bar-icons/spec.md) first in the VivArcDi group: one button per
pinned extension, Copy link, Site controls. Vivaldi decides per page whether it offers Reader Mode; the
module neither draws it nor runs its action, it only keeps it visible and in that place.

| Case | Today | After |
|---|---|---|
| Order of the pill | extension shortcuts, Copy link, Site controls (`AddressActionSet.current`, `src/modules/addressactions/AddressActionSet.ts` lines 101-105) | Reader Mode, then the VivArcDi group of 078, 096 and 119 |
| Vivaldi's page buttons of the field | QR code, PWA install and Translate hidden; Reader Mode left as Vivaldi draws it (`src/styles/site-controls.scss` lines 4-14) | QR code and PWA install still hidden, Translate stays hidden and takes no room per 119; Reader Mode visible at rest, first, with no hover needed |
| Narrow bar | group centered; Copy link and extension shortcuts hidden; Site controls shown (`src/styles/address-actions.scss` lines 88-108) | Reader Mode stays, first; Copy link and extension shortcuts hidden; Site controls stays, as 080 FR-7 says; row centered, no gap |
| Page with Reader Mode | left as Vivaldi draws it, after our group | it takes the first place, alone before our group |
| Page without Reader Mode | our buttons first | our buttons first, no gap |
| Tooltips | native tooltip may be hidden; ours labelled | Reader Mode keeps Vivaldi's own label, ours keep theirs |
| Site controls panel | its Translate row presses the native Translate button, disabled when missing | unchanged; 119 keeps it and the hiding of the native item |

This spec leaves [080](../080-address-popups-escape-sidebar/spec.md) FR-7 and AC-11 as they are: in the
`narrow` bar Site controls still stays visible alone among the VivArcDi buttons, and Copy link and the
extension shortcuts stay hidden. Reader Mode joins them before the group. The 243 px and 330 px bars of
[078 AC-24](../078-url-pill-actions/spec.md) do not carry the `narrow` class
([080 Q-15](../080-address-popups-escape-sidebar/spec.md)), so that scenario stays as it is.

## Requirements

### Functional

- **FR-1.** WHILE the address field is in the tab bar, THE module SHALL show, at the right end of the
  field, Vivaldi's Reader Mode button first, then the buttons of [078](../078-url-pill-actions/spec.md)
  and [096](../096-site-controls-panel/spec.md), with the Translate button of
  [119](../119-address-bar-icons/spec.md) first in the VivArcDi group: one per pinned extension, Copy
  link, Site controls. The native Reader Mode button SHALL be first of the pill.
- **FR-2.** THE module SHALL NOT hide the Reader Mode button of the tab-bar field. It SHALL keep hiding
  `.create-qr-code` and `.PwaInstallButton`, and SHALL NOT change the field of the main bar; 119 covers
  the Translate item and its dialog.
- **FR-3.** WHILE the page offers Reader Mode, its button SHALL be visible in the field at rest, always,
  with no hover needed. IF Vivaldi hides it at rest, THEN THE module SHALL make it visible with CSS while
  the page offers it, and the design SHALL keep its action working.
- **FR-4.** IF the page offers no Reader Mode, THEN the field SHALL show the buttons of 078, 096 and 119
  from the start with no gap; IF it offers Reader Mode, THEN that button SHALL take the first place.
- **FR-5.** WHILE the tab bar is narrow (`#tabs-tabbar-container.narrow`), the Reader Mode button SHALL
  stay visible at rest and first, with no hover needed, and the Copy link and extension shortcut buttons
  SHALL be hidden; Site controls SHALL stay visible as [080 FR-7](../080-address-popups-escape-sidebar/spec.md)
  says, and 119 hides its Translate button there. The row SHALL stay centered and SHALL leave no gap
  where the hidden buttons were.
- **FR-6.** THE Reader Mode button SHALL keep Vivaldi's own `title` and `aria-label` and SHALL run
  Vivaldi's own action. The module SHALL NOT attach a click handler to it and SHALL NOT call a
  reading-mode API for it.
- **FR-7.** The buttons of 078 and 096 SHALL keep their `aria-label` and `title`, as [078
  AC-12](../078-url-pill-actions/spec.md) says.
- **FR-8.** The site controls panel of [096](../096-site-controls-panel/spec.md), including its
  Translate row, SHALL keep working as 096 and [119](../119-address-bar-icons/spec.md) say; this spec
  does not change it.
- **FR-9.** WHEN Vivaldi replaces the address field or its right container, the VivArcDi group SHALL be
  back after the native page buttons, once, within one frame, and SHALL NOT be drawn twice.

### Non-functional

- **NFR-1.** No button of this spec SHALL change the width or height of the address field or of its row;
  the native Reader Mode button and the group share the room the field already has.
- **NFR-2.** Vivaldi SHALL never be blocked: IF the native Reader Mode button cannot be found or its
  place cannot be read, THEN the field SHALL show the buttons of 078, 096 and 119 as they are today and
  log nothing.
- **NFR-3.** The group SHALL keep the theme colors (`--vivarcdi-*`) and be legible in the light and dark
  themes; the native button keeps Vivaldi's own look.
- **NFR-4.** The module SHALL import `core/` and `shared/` only, take every Vivaldi selector from the
  catalog, and keep its `src/styles` files in `src/config.json`.
- **NFR-5.** The code SHALL be written test-first, as [078 NFR-5](../078-url-pill-actions/spec.md) says.
- **NFR-6.** macOS and Debian SHALL behave the same, and stable 8.3 and snapshot 8.4 SHALL behave the
  same.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the address field is in the tab bar and the page offers Reader Mode, THE Reader Mode button SHALL be visible at rest, with no hover, and be the first of the pill, before the VivArcDi group of 078, 096 and 119. | live: `reader mode comes first in the pill` |
| AC-2 | THE module SHALL NOT hide the Reader Mode button of the tab-bar field, and SHALL keep hiding `.create-qr-code` and `.PwaInstallButton` as 096 says. | auto: `reader mode is not hidden in the tab bar field` |
| AC-3 | WHILE the tab bar is narrow, THE Reader Mode button SHALL stay visible at rest and first, with no hover, Copy link and the extension shortcuts SHALL be hidden, and Site controls SHALL stay as 080 says. | live: `reader mode stays in a narrow bar` |
| AC-4 | WHILE the tab bar is narrow, THE VivArcDi group SHALL keep Site controls and Copy link and the extension shortcuts SHALL have no box; THE row SHALL stay centered and SHALL leave no gap where the hidden buttons were. | auto: `a narrow bar centers the site controls and hides the rest` |
| AC-5 | IF the page offers no Reader Mode, THEN the buttons of 078, 096 and 119 SHALL come first with no gap; IF it offers Reader Mode, THEN it SHALL take the first place. | live: `a page without reader mode keeps our buttons first` |
| AC-6 | THE Reader Mode button SHALL keep Vivaldi's own tooltip, and the buttons of 078 and 096 SHALL keep theirs. | auto: `the pill keeps the native tooltips and ours` |
| AC-7 | WHEN Vivaldi replaces the address field, THE VivArcDi group SHALL be back after the native page buttons, once, within one frame. | auto: `the group stays after the page buttons after a re-render` |
| AC-8 | WHEN Tore looks at the pill on macOS and Debian, THE Reader Mode button SHALL read as Vivaldi's own, stay visible at rest and first, with no hover, in a full and in a narrow bar, and show Vivaldi's tooltip. | manual |

AC-8 is the one manual check for all the criteria above.

## Out of scope

- Drawing a Reader Mode button of VivArcDi, with an icon or an action of its own: the native Reader Mode
  button is Vivaldi's own. Translate is drawn by [119](../119-address-bar-icons/spec.md).
- Reader Mode on a page where Vivaldi does not offer it.
- The QR code and PWA install buttons: they stay hidden as [096 FR-4](../096-site-controls-panel/spec.md)
  says.
- Moving Vivaldi's toolbar buttons into the pill, the alternative of Q-1.
- The site controls panel and its Translate row: [096](../096-site-controls-panel/spec.md) and
  [119](../119-address-bar-icons/spec.md).
- The keyboard path in a narrow bar (Tab, Enter and Space): a known limit of
  [078 Q-8](../078-url-pill-actions/spec.md).
- The bookmark button ([119](../119-address-bar-icons/spec.md)) and the page-load indicator: Vivaldi's,
  in the place Vivaldi gives them.
- The Back, Forward and Reload row and the waves ([074](../074-toolbar-waves/spec.md)).

## Open questions

- [x] **Q-1.** Where does the native Reader Mode button come from? **Recommendation:** Vivaldi's page
  buttons of the tab-bar field, made visible and ordered first (option A). They are already in the DOM
  ([096 design](../096-site-controls-panel/design.md) line 302), Vivaldi decides per page whether to
  offer them. Option B, Vivaldi's own toolbar buttons moved into the pill, has no recorded Reader Mode
  item in the toolbar lists and takes a native node away from its toolbar, which may break Vivaldi's own
  handlers. Recommend A.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the native page buttons of the
  tab-bar field, made visible and first. The Translate part of that answer is now
  [119 Q-2](../119-address-bar-icons/spec.md): VivArcDi draws its own Translate button.
- [x] **Q-2.** What happens to the Translate row of the [096](../096-site-controls-panel/spec.md) panel now
  that Translate is in the pill? **Recommendation:** keep it as it is. It presses the same native button
  and is the only control that reads Show original and reverts the page; its auto test stays. Alternative
  A: show the row only while the tab is translated (Show original), and hide it otherwise. Alternative B:
  remove it from the panel as a duplicate of the pill, which changes 096's Page actions row and its tests.
  Tore decides.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the Translate row of the panel stays
  as it is. This question, and the Translate part of this spec, moved to
  [119](../119-address-bar-icons/spec.md) on 2026-12-28 (Tore, in chat, Q-2); the row stays unchanged.
- [ ] **Q-3.** How is Reader Mode told apart from the other `button-toolbar`-only items, the Feed item
  above all ([096 design](../096-site-controls-panel/design.md) line 524)? **Recommendation:** a probe on the
  lab on a page with a reader view (`npm run live -- --probe <file>`) lists the right container's
  children with their classes, `data-name`, `title` and `aria-label`; the design picks the stable
  attribute, preferably the inner button's `data-name`, and never the position. Until the probe answers,
  the spec says "Vivaldi's Reader Mode button" and leaves the rule to the design.
- [x] **Q-4.** Is the native Reader Mode button visible at rest or only while the pointer is over the
  field? [096](../096-site-controls-panel/spec.md) says Vivaldi shows its page buttons on hover, and its
  design says the items are in the DOM. **Recommendation:** a probe measures the computed `display`,
  `visibility` and `opacity` of the item at rest and with the pointer over the field. FR-3 asks for
  visible at rest; if Vivaldi hides it, the module makes it visible with CSS while the page offers it,
  and the design says how its action still opens. Translate was measured separately by 119.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the native page buttons are visible at
  rest, always, whenever Vivaldi offers them for the page, and no hover is needed.
- [ ] **Q-5.** Which page proves the live checks, and does Vivaldi offer Reader Mode on it? The live
  helper of 078 and 096 navigates to `file:///` (`tests/live/scenarios/addressActions.ts` line 9), where
  a page may offer none. **Recommendation:** the scenario serves its own page on
  `http://127.0.0.1:<port>` with a long article, as
  `opens-the-settings-page-from-a-focused-web-page.live.ts` already does, and a probe measures whether
  Vivaldi offers Reader Mode on it. If it does not, the checks move to the page the lab can reach and
  the design says which. The Translate page is measured by the design of
  [119](../119-address-bar-icons/spec.md).

## References

- Tore's decision of 2026-12-10 in chat, with two screenshots of the lab.
- [078 Address field actions](../078-url-pill-actions/spec.md), [096 Site controls panel](../096-site-controls-panel/spec.md),
  [080 Address popups escape the sidebar](../080-address-popups-escape-sidebar/spec.md) (FR-7 and AC-11 unchanged),
  [119 Clear icons in the address bar](../119-address-bar-icons/spec.md) (Translate).
- [096 design](../096-site-controls-panel/design.md), native page buttons and Reader Mode item.
- `src/modules/addressactions/NativePageButtons.ts`, `AddressActionSet.ts`, `AddressActions.ts`.
- `src/styles/address-actions.scss` lines 88-108, `src/styles/site-controls.scss` lines 4-14,
  `src/styles/_vivaldi.scss` line 7.
- CI run 48595997523: artifacts `live-stable-8.3.4191.57` and `live-snapshot-8.4.4254.33`.
- `tests/live/scenarios/addressActions.ts`, `address-buttons-open-their-popup-with-a-narrow-bar.live.ts`,
  `site-controls-button-is-reachable-in-the-narrow-bar.live.ts` (080 AC-11, unchanged),
  `tests/modules/addressactions/NativePageButtons.test.ts`.
