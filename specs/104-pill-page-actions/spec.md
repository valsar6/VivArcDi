# 104 Reader Mode and Translate first in the address pill

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Amends | [078](../078-url-pill-actions/spec.md): Expected behavior and FR-1, the native Reader Mode and Translate buttons come before the VivArcDi group; FR-5, the native page buttons of the tab-bar field are no longer all hidden. [096](../096-site-controls-panel/spec.md): FR-4 and AC-6, only the QR code and the PWA install button are hidden and the test is renamed; the Translate row of the panel is Q-2. [080](../080-address-popups-escape-sidebar/spec.md): FR-7, AC-11 and Amendment Q-15, in the narrow bar the two native page buttons are shown and the whole VivArcDi group is hidden, Site controls included; its live scenario `site controls button is reachable in the narrow bar` is retired and its purpose moves to AC-3 and AC-4 here. |
| Builds on | [074](../074-toolbar-waves/spec.md): the address field in the tab bar. [096](../096-site-controls-panel/spec.md): the panel and `NativePageButtons`. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Tore decided on 2026-12-10, in chat, with two screenshots of the lab: in the address pill of the sidebar
tab bar, the first two icons are Vivaldi's native Reader Mode and Translate page buttons, visible at
rest with no hover, then the buttons VivArcDi draws (pinned extension shortcuts, Copy link, Site
controls). When the tab bar is narrow, the two native buttons stay visible and first, and Copy link,
Site controls and the extension shortcuts hide to make room. Today the module hides Vivaldi's page
buttons of that field; this spec keeps Reader Mode and Translate, puts them first, and changes what the
narrow bar hides.

## What was measured

- The CI artifacts of run 48595997523, stable 8.3.4191.57 and snapshot 8.4.4254.33, capture
  `window.html` on the start page: the field has the left `.toolbar-insideinput` with `SiteInfoButton`
  only and the right one empty. A start page offers no page button, so the two classes cannot be read
  from these captures.
- The Translate item has no stable class: it is a direct child of the right `.toolbar-insideinput` with
  exactly `button-toolbar` and a UUID (`src/modules/addressactions/NativePageButtons.ts` lines 9-11 and
  25-28; [096 design](../096-site-controls-panel/design.md) lines 513-519). The same class shape is used
  by status-bar items in the artifact (`PageActions`, `AutoHideToggle`, `UpdateButton`), so the shape
  alone does not name the Translate button.
- The Reader View item is a `button-toolbar` with no UUID, a shape it shares with the Feed item
  ([096 design](../096-site-controls-panel/design.md) line 524). No attribute that tells the two apart is
  recorded; Q-3.
- On a German Wikipedia page with the field in the tab bar, the `.toolbar-insideinput` held 13 items
  and the Translate item was marked ([096 design](../096-site-controls-panel/design.md) line 302): the page
  buttons are in the DOM; they are visible at rest whenever Vivaldi offers them for the page (Q-4,
  answered).
- Today the module hides the named `.create-qr-code` and `.PwaInstallButton`, and the Translate item
  with `visibility: hidden` while its `.button-popup` stays visible (`src/styles/site-controls.scss`
  lines 4-14).
- The narrow bar is `#tabs-tabbar-container.narrow` (`src/styles/_vivaldi.scss` line 7). Its rules
  center the group, hide Copy link and the extension shortcuts, and leave Site controls visible
  (`src/styles/address-actions.scss` lines 88-108).
- The screenshot of the narrow-bar scenario in the snapshot artifact
  (`address-buttons-open-their-popup-with-a-narrow-bar.png`) shows the window after the scenario
  restored the field to the main bar; the pill is not in the capture. The narrow rendering is read from
  the stylesheet, not from a screenshot.

## User stories

- **US-1.** As a reader, I want Reader Mode as the first icon of the address pill, so that I open the
  article view without hunting for it.
- **US-2.** As a user on a page in another language, I want Translate as the second icon, so that the
  page I am reading can be translated from where I read its address.
- **US-3.** As a user with a narrow sidebar, I want the two page buttons to stay and the other buttons to
  make room, so that the field never changes under my pointer.

## Expected behavior

The right end of the address field of the tab bar shows Vivaldi's Reader Mode and Translate page
buttons first, in this order, always visible at rest whenever Vivaldi offers them for the page and
with no hover needed, then the buttons of [078](../078-url-pill-actions/spec.md) and
[096](../096-site-controls-panel/spec.md): one button per pinned extension, Copy link, Site controls.
Vivaldi decides per page whether it offers Reader Mode and Translate; the module neither draws them nor
runs their actions, it only keeps them visible and in that place.

| Case | Today | After |
|---|---|---|
| Order of the pill | extension shortcuts, Copy link, Site controls (`AddressActionSet.current`, `src/modules/addressactions/AddressActionSet.ts` lines 101-105) | Reader Mode, Translate, extension shortcuts, Copy link, Site controls |
| Vivaldi's page buttons of the field | QR code and PWA install hidden; Translate hidden while its popup stays (`src/styles/site-controls.scss` lines 4-14) | QR code and PWA install still hidden; Reader Mode and Translate visible at rest, first, with no hover needed |
| Narrow bar | group centered; Copy link and extension shortcuts hidden; Site controls shown (`src/styles/address-actions.scss` lines 88-108) | Reader Mode and Translate stay, first; Copy link, Site controls and extension shortcuts hidden; row centered, no gap |
| Page with neither page button | our buttons first | our buttons first, no gap |
| Page with one page button | it is hidden today (Translate) or left as Vivaldi draws it (Reader Mode) | it takes the first place, alone |
| Tooltips | native ones hidden; ours labelled | native ones keep Vivaldi's own label, ours keep theirs |
| Site controls panel | its Translate row presses the native Translate button, disabled when missing | unchanged unless Q-2 says otherwise |

Vivaldi's bookmark button and page-load indicator keep the place Vivaldi gives them; this spec orders
the two page buttons before the VivArcDi group, not relative to Vivaldi's other items.

This spec changes [080](../080-address-popups-escape-sidebar/spec.md) Amendment Q-15: it kept the Site
controls button in the `narrow` bar and hid only Copy link and the extension shortcuts. With the two
native page buttons in the pill, the whole VivArcDi group hides in that bar, Site controls included, so
080 FR-7 and AC-11 are amended and the live scenario `site controls button is reachable in the narrow
bar` is retired. The 243 px and 330 px bars of [078 AC-24](../078-url-pill-actions/spec.md) do not carry
the `narrow` class ([080 Q-15](../080-address-popups-escape-sidebar/spec.md)), so that scenario stays as
it is.

## Requirements

### Functional

- **FR-1.** WHILE the address field is in the tab bar, THE module SHALL show, at the right end of the
  field, Vivaldi's Reader Mode button and Vivaldi's Translate button, in this order, then the buttons of
  [078](../078-url-pill-actions/spec.md) and [096](../096-site-controls-panel/spec.md): one per pinned
  extension, Copy link, Site controls. The two native buttons SHALL be the first two of the pill.
- **FR-2.** THE module SHALL NOT hide the Reader Mode and Translate buttons of the tab-bar field. It
  SHALL keep hiding `.create-qr-code` and `.PwaInstallButton`, and SHALL NOT change the field of the
  main bar.
- **FR-3.** WHILE the page offers Reader Mode or Translate, its button SHALL be visible in the field at
  rest, always, with no hover needed. IF Vivaldi hides it at rest, THEN THE module SHALL make it visible
  with CSS while the page offers it, and the design SHALL keep its dialog able to open.
- **FR-4.** IF the page offers neither Reader Mode nor Translate, THEN the field SHALL show the buttons
  of 078 and 096 from the start with no gap; IF it offers one of the two, THEN that button SHALL take
  the first place.
- **FR-5.** WHILE the tab bar is narrow (`#tabs-tabbar-container.narrow`), the Reader Mode and Translate
  buttons SHALL stay visible at rest and first, with no hover needed, and the Copy link, Site controls
  and extension shortcut buttons SHALL be hidden; the row SHALL stay centered and SHALL leave no gap
  where the hidden buttons were.
- **FR-6.** THE Reader Mode and Translate buttons SHALL keep Vivaldi's own `title` and `aria-label` and
  SHALL run Vivaldi's own action. The module SHALL NOT attach a click handler to them and SHALL NOT
  call `translatePage`, `tabsPrivate` or a reading-mode API for them.
- **FR-7.** The buttons of 078 and 096 SHALL keep their `aria-label` and `title`, as [078
  AC-12](../078-url-pill-actions/spec.md) says.
- **FR-8.** The site controls panel of [096](../096-site-controls-panel/spec.md) SHALL keep working: its
  Translate row SHALL keep pressing the native Translate button of the field, now visible, and Show
  original as 096 says. The module SHALL keep a way to find that button while it is visible.
- **FR-9.** WHEN Vivaldi replaces the address field or its right container, the VivArcDi group SHALL be
  back after the native page buttons, once, within one frame, and SHALL NOT be drawn twice.

### Non-functional

- **NFR-1.** No button of this spec SHALL change the width or height of the address field or of its row;
  the two native buttons and the group share the room the field already has.
- **NFR-2.** Vivaldi SHALL never be blocked: IF a native page button cannot be found or its place
  cannot be read, THEN the field SHALL show the buttons of 078 and 096 as they are today and log
  nothing.
- **NFR-3.** The group SHALL keep the theme colors (`--vivarcdi-*`) and be legible in the light and dark
  themes; the native buttons keep Vivaldi's own look.
- **NFR-4.** The module SHALL import `core/` and `shared/` only, take every Vivaldi selector from the
  catalog, and keep its `src/styles` files in `src/config.json`.
- **NFR-5.** The code SHALL be written test-first, as [078 NFR-5](../078-url-pill-actions/spec.md) says.
- **NFR-6.** macOS and Debian SHALL behave the same, and stable 8.3 and snapshot 8.4 SHALL behave the
  same.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the address field is in the tab bar and the page offers both, THE Reader Mode and Translate buttons SHALL be visible at rest, with no hover, and be the first two of the pill, before the pinned extension shortcuts, Copy link and Site controls. | live: `reader and translate come first in the pill` |
| AC-2 | THE module SHALL NOT hide the Reader Mode and Translate buttons of the tab-bar field, and SHALL keep hiding `.create-qr-code` and `.PwaInstallButton`. | auto: `only the qr code and pwa install buttons are hidden in the tab bar field` |
| AC-3 | WHILE the tab bar is narrow, THE Reader Mode and Translate buttons SHALL stay visible at rest and first, with no hover, and Copy link, Site controls and the extension shortcuts SHALL be hidden. | live: `reader and translate stay in a narrow bar` |
| AC-4 | WHILE the tab bar is narrow, THE VivArcDi group SHALL have no box, THE row SHALL stay centered and SHALL leave no gap where the hidden buttons were. | auto: `a narrow bar centers the page buttons and hides the rest` |
| AC-5 | IF the page offers neither Reader Mode nor Translate, THEN the buttons of 078 and 096 SHALL come first with no gap; IF it offers one, THEN it SHALL take the first place. | live: `a page without page buttons keeps our buttons first` |
| AC-6 | WHEN the Translate button of the field is pressed, Vivaldi's own translate dialog SHALL open, and the module SHALL NOT call a translation API for it. | live: `translate in the pill opens the translate dialog` |
| AC-7 | THE Reader Mode and Translate buttons SHALL keep Vivaldi's own tooltips, and the buttons of 078 and 096 SHALL keep theirs. | auto: `the pill keeps the native tooltips and ours` |
| AC-8 | THE site controls panel SHALL keep pressing the native Translate button of the field, visible now, and offer Show original as [096 AC-4b](../096-site-controls-panel/spec.md) says. | auto: `translate opens the native translate dialog` (096 AC-4b, unchanged) |
| AC-9 | WHEN Vivaldi replaces the address field, THE VivArcDi group SHALL be back after the native page buttons, once, within one frame. | auto: `the group stays after the page buttons after a re-render` |
| AC-10 | WHEN Tore looks at the pill on macOS and Debian, THE two page buttons SHALL read as Vivaldi's own, stay visible at rest and first, with no hover, in a full and in a narrow bar, and show Vivaldi's tooltips. | manual |

AC-10 is the one manual check for all the criteria above.

## Out of scope

- Drawing a Reader Mode or a Translate button of VivArcDi, with an icon or an action of its own: the two
  are Vivaldi's own buttons.
- Reader Mode on a page where Vivaldi does not offer it, and the translation of a page Vivaldi does not
  translate.
- The QR code and PWA install buttons: they stay hidden as [096 FR-4](../096-site-controls-panel/spec.md)
  says.
- Moving Vivaldi's toolbar buttons into the pill, the alternative of Q-1, unless Tore chooses it.
- A change of the site controls panel beyond the answer to Q-2.
- The keyboard path in a narrow bar (Tab, Enter and Space): a known limit of
  [078 Q-8](../078-url-pill-actions/spec.md).
- The bookmark button and the page-load indicator: Vivaldi's, in the place Vivaldi gives them.
- The Back, Forward and Reload row and the waves ([074](../074-toolbar-waves/spec.md)).

## Open questions

- [x] **Q-1.** Where do the two native buttons come from? **Recommendation:** Vivaldi's page buttons of
  the tab-bar field, made visible and ordered first (option A). They are already in the DOM ([096
  design](../096-site-controls-panel/design.md) line 302), Vivaldi decides per page whether to offer them,
  and the panel already presses the Translate item. Option B, Vivaldi's own toolbar buttons moved into
  the pill, has no recorded Reader Mode or Translate item in the toolbar lists and takes a native node
  away from its toolbar, which may break Vivaldi's own handlers. Recommend A.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the native page buttons of the
  tab-bar field, made visible and first.
- [x] **Q-2.** What happens to the Translate row of the [096](../096-site-controls-panel/spec.md) panel now
  that Translate is in the pill? **Recommendation:** keep it as it is. It presses the same native button
  and is the only control that reads Show original and reverts the page; its auto test stays. Alternative
  A: show the row only while the tab is translated (Show original), and hide it otherwise. Alternative B:
  remove it from the panel as a duplicate of the pill, which changes 096's Page actions row and its tests.
  Tore decides.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the Translate row of the panel stays
  as it is.
- [ ] **Q-3.** How is Reader Mode told apart from the other `button-toolbar`-only items, the Feed item
  above all ([096 design](../096-site-controls-panel/design.md) line 524)? **Recommendation:** a probe on the
  lab on a page with a reader view (`npm run live -- --probe <file>`) lists the right container's
  children with their classes, `data-name`, `title` and `aria-label`; the design picks the stable
  attribute, preferably the inner button's `data-name`, and never the position. Until the probe answers,
  the spec says "Vivaldi's Reader Mode button" and leaves the rule to the design.
- [x] **Q-4.** Are the two native buttons visible at rest or only while the pointer is over the field?
  [096](../096-site-controls-panel/spec.md) says Vivaldi shows its page buttons on hover, and its design
  says the items are in the DOM. **Recommendation:** a probe measures the computed `display`,
  `visibility` and `opacity` of the two items at rest and with the pointer over the field. FR-3 asks for
  visible at rest; if Vivaldi hides them, the module makes them visible with CSS while the page offers
  them, and the design says how the translate dialog still opens.
  Answered (Tore, 2026-12-10, in chat): option A, as recommended: the two native buttons are visible at
  rest, always, whenever Vivaldi offers them for the page, and no hover is needed.
- [ ] **Q-5.** Which page proves the live checks, and does Vivaldi offer Translate and Reader Mode on it?
  The live helper of 078 and 096 navigates to `file:///` (`tests/live/scenarios/addressActions.ts` line
  9), where a page may offer neither. **Recommendation:** the scenario serves its own page on
  `http://127.0.0.1:<port>` with `<html lang="de">` and a long article, as
  `opens-the-settings-page-from-a-focused-web-page.live.ts` already does, and a probe measures whether
  Vivaldi offers Translate and Reader Mode on it. If it offers only one, the two live scenarios split:
  order and narrow bar on that page, the translate dialog on the page that offers Translate. If neither
  is offered on a local page, the checks move to the page the lab can reach and the design says which.

## References

- Tore's decision of 2026-12-10 in chat, with two screenshots of the lab.
- [078 Address field actions](../078-url-pill-actions/spec.md), [096 Site controls panel](../096-site-controls-panel/spec.md),
  [080 Address popups escape the sidebar](../080-address-popups-escape-sidebar/spec.md) (Amendment Q-15).
- [096 design](../096-site-controls-panel/design.md), native page buttons and Translate dialog.
- `src/modules/addressactions/NativePageButtons.ts`, `AddressActionSet.ts`, `SiteControlsWindowBuilder.ts`
  (line 48), `panel/TranslatePageAction.ts`, `panel/PageActionsRow.ts`.
- `src/styles/address-actions.scss` lines 88-108, `src/styles/site-controls.scss` lines 4-14,
  `src/styles/_vivaldi.scss` line 7.
- CI run 48595997523: artifacts `live-stable-8.3.4191.57` and `live-snapshot-8.4.4254.33`.
- `tests/live/scenarios/addressActions.ts`, `address-buttons-open-their-popup-with-a-narrow-bar.live.ts`,
  `site-controls-button-is-reachable-in-the-narrow-bar.live.ts` (retired by this spec),
  `tests/modules/addressactions/NativePageButtons.test.ts`.
