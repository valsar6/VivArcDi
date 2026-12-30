# 119 Clear icons in the address bar

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-28 (in chat): Q-1 yes, the bookmark button leaves the sidebar address bar and Translate takes its place; Q-2 option A, our own Translate button in the address bar, and the Translate row of the 096 panel stays; the three points confirmed: Translate only while Vivaldi offers it with the other icons never moving, the `translate` option on by default, and Copy link copying the active tab's address without closing the address or taking its focus |
| Amends | [082](../082-address-edit-popup/spec.md): FR-5 and AC-6, the info icon gets a drawing; FR-10 and AC-11, Copy link stays visible and usable in the open panel while the other buttons hide and take no room. [078](../078-url-pill-actions/spec.md): FR-1, Translate joins the group and comes first, and the bookmark button leaves the field. [096](../096-site-controls-panel/spec.md): FR-4, the hidden Translate item takes no room. |
| Amendment | 2026-12-29: AC-11 replaces the manual checklist with a live check: at rest and with the address open, in the light and dark themes, the icons keep one 16 px drawing and equal steps, stand out from the field at 3:1 or more, and the lit Translate button stands out at 3:1 or more from its accent background. Approved by Tore, 2026-12-29 (in chat). |
| Amendment | 2026-12-30: the site information icon is an "i" drawn as a lighthouse (FR-1, AC-1 and AC-11 changed). Tore's idea and choice. Approved by Tore, 2026-12-30, in chat; not yet implemented |
| Relates to | [104](../104-pill-page-actions/spec.md) (Draft): its Translate part moves here (Q-2); Reader Mode stays there. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Tore reported on 2026-12-28, with a screenshot, that the address bar of the sidebar is hard to read: the
site information button is an empty circle, and the bookmark button is badly spaced and of little use. He
wants translation and copying the address in the foreground instead. This spec gives the bar one set of
evenly spaced icons, both at rest and while the address is edited: Translate takes the bookmark's place
as the first icon, and the bookmark button leaves the sidebar address bar.

![Today and the proposal, at rest and while editing](mockup.png)

The picture is a mockup drawn with the sizes of the stylesheet, not a capture of Vivaldi.

## What causes it today

Read in the code of `main` at 0.115.1 and in Tore's screenshot; not measured on a running Vivaldi.

| Seen | Cause |
|---|---|
| Empty circle | `AddressEditInfoButton` creates a `button` with a label and no icon, and the stylesheet gives it a position and a size only, so the browser's default button border and background show |
| Hole between the bookmark and the circle | While the panel is open the 078 group is hidden with `visibility: hidden`, so Copy link and Site controls keep their room |
| No Translate | 096 hides Vivaldi's Translate item with `visibility: hidden`; the action is only in the site controls panel, two clicks away |
| Heavy dark outline, and the bar touching the Reload button | Seen in the screenshot; the cause is not known yet and the design measures it |

## User stories

- **US-1.** As a user, I want the site information button to look like information, so that I know what it
  opens before I click it.
- **US-2.** As a user on a page in another language, I want Translate in the address bar, so that I reach it
  in one click.
- **US-3.** As a user, I want Copy link there also while the address is open, so that I never look for it.

## Expected behavior

| State | Icons at the right, in order |
|---|---|
| At rest | Translate, pinned extensions, Copy link, Site controls (sliders) |
| Address open | Translate, Copy link, Site information (an "i" drawn as a lighthouse; amended 2026-12-30) |

- The icons share one size, one stroke and one step, with no hole between them; the tower and the lamp of the
  lighthouse are filled.
- **Translate** opens Vivaldi's own dialog, with the target language and "Always translate", as the site
  controls panel does. While the page is translated the icon is lit in the accent color, reads "Show
  original", and a click brings the original back.
- Translate shows only on a page Vivaldi can translate. It is the first icon, so the others never move.
- **Copy link** copies the address of the active tab, not the text being typed, and confirms it.
- **The bookmark button** leaves the address bar of the sidebar. Cmd/Ctrl+D keeps working.
- The open address bar has a thin border and a soft shadow, and does not cover the row above it.

## Requirements

### Functional

- **FR-1.** THE site information button of the open address SHALL draw an "i" inside a circle, with the look
  of the other icons and no browser default border or background. Its label and its action SHALL NOT change.
  Amended 2026-12-30: the "i" SHALL be a lighthouse instead of an "i" in a circle. Its stem is a
  tapered tower with a gallery sticking out at the top left (the top serif of the "i"), its foot is the base (the
  bottom serif), and its dot is the lamp, with one ray on each side. The label stays on hover, through the `title`
  the button already has.

  | Part | Drawing in the 16 px box |
  |---|---|
  | Tower, filled | `M5 6.2h4.4v1.6l.9 6H5.9l.8-6H5z` |
  | Base and rays, stroke 1.5 | `M2.3 3h2.2M11.5 3h2.2M4.5 14.2h7` |
  | Lamp, filled | circle at 8, 3 with radius 1.8 |
- **FR-2.** WHILE Vivaldi offers Translate for the page, THE field SHALL draw a Translate button of ours as
  the first icon, at rest and while the address is open; otherwise it SHALL NOT draw it.
- **FR-3.** WHEN Translate is pressed, THE module SHALL do what the Translate action of 096 does: open
  Vivaldi's dialog, or show the original of a translated page. IF the address is open, THEN it SHALL close
  first.
- **FR-4.** WHILE the tab is translated, THE Translate button SHALL be lit and labelled "Show original".
- **FR-5.** WHILE the address is open, Copy link SHALL be visible and usable, and pressing it SHALL NOT close
  the address or take the focus from it. The pinned extensions and Site controls SHALL be hidden and take
  no room.
- **FR-6.** THE bookmark button of the tab-bar field SHALL be hidden and take no room. It SHALL stay in the
  DOM, so that a bookmark popup opened in another way still shows.
- **FR-7.** Vivaldi's own Translate item SHALL take no room, and its dialog SHALL still open fully visible,
  at any width of the sidebar.
- **FR-8.** WHILE the address is open, its border SHALL be 1 px in the border color of the theme, and the
  field SHALL NOT overlap the Back, Forward and Reload row.
- **FR-9.** A module option `translate` (default on) SHALL turn the Translate button off.

### Non-functional

- **NFR-1.** The buttons SHALL NOT change the size of the field or of its row.
- **NFR-2.** IF something of Vivaldi that a button needs is missing, THEN only that button SHALL be left out.
- **NFR-3.** The icons SHALL be legible in the light and dark themes, with a visible focus ring.
- **NFR-4.** The main bar's own address field SHALL NOT change.
- **NFR-5.** Stable and snapshot Vivaldi, macOS and Debian SHALL behave the same.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE site information button SHALL hold the drawing of an "i" as a lighthouse (amended 2026-12-30) and keep its label. | auto: `the site information button draws its icon` |
| AC-2 | WHILE Vivaldi offers Translate, THE Translate button SHALL be the first of the group; otherwise it SHALL NOT be drawn. | auto: `translate is the first address button while vivaldi offers it` |
| AC-3 | WHEN Translate is pressed, THE address SHALL close if open and the native Translate button SHALL be pressed. | auto: `translate in the address bar opens the native dialog` |
| AC-4 | WHILE the tab is translated, THE button SHALL be lit, read "Show original" and revert the page when pressed. | auto: `translate in the address bar shows the original of a translated page` |
| AC-5 | WHILE the address is open, THE visible icons SHALL be Translate (when offered), Copy link and Site information, with equal steps between them. | live: `the open address shows evenly spaced icons` |
| AC-6 | WHEN Copy link is pressed while the address is open, THE clipboard SHALL hold the address of the tab and the address SHALL stay open. | live: `copy link works while the address is open` |
| AC-7 | THE bookmark button of the tab-bar field SHALL be invisible and 0 px wide, and the one of the main bar SHALL NOT change. | live: `the bookmark button leaves the sidebar address bar` |
| AC-8 | WHEN Translate is pressed in a narrow sidebar on a page in another language, THE dialog SHALL be fully visible. | live: `the translate dialog is visible from the address bar` |
| AC-9 | WHILE the address is open, ITS border SHALL be 1 px and it SHALL NOT overlap the Back, Forward and Reload row. | live: `the open address keeps clear of the navigation row` |
| AC-10 | WHERE the option `translate` is off, THE Translate button SHALL NOT be drawn. | auto: `translate is not drawn when its option is off` |
| AC-11 | At rest and with the address open, in the light and dark themes, THE visible icons SHALL hold one 16 px drawing with one stroke and equal steps between them, SHALL stand out from the field at a contrast of at least 3:1, and the lit Translate button SHALL stand out from its accent background at a contrast of at least 3:1. Amended 2026-12-30: the filled parts of the lighthouse take the color of the strokes. | live: `the address bar icons stay clear in light and dark` |

## Out of scope

- Translating without Vivaldi's dialog, or choosing the languages: "Always translate" of the dialog does it.
- Reader Mode in the address bar: [104](../104-pill-page-actions/spec.md).
- The icon-only compact bar, which keeps Site controls alone.
- The contents of the site information popup and of the site controls panel.

## Open questions

- [x] **Q-1.** Does the bookmark button leave the address bar? Proposed answer: yes. Cmd/Ctrl+D already adds
  the page to the workspace favorites ([012](../012-editable-folders/spec.md)), and the room goes to the
  address.
  Answered (Tore, 2026-12-28, in chat): yes. The bookmark button leaves the address bar of the sidebar,
  hidden and taking no room, and stays in the DOM so that a bookmark popup opened another way still
  works; Cmd/Ctrl+D keeps working, and the bookmark button of the main bar does not change. Translate
  takes its place.
- [x] **Q-2.** 104 planned to show Vivaldi's own Translate button in the bar at rest. Proposed answer: draw
  ours instead, so that it matches the other icons and lights up when the page is translated; 104 keeps
  Reader Mode only.
  Answered (Tore, 2026-12-28, in chat): option A, as proposed. Our own Translate button comes first in
  the group at rest and while the address is open, opens Vivaldi's dialog, and is lit, reading "Show
  original", while the tab is translated; a click then brings the original back. The Translate row of
  the 096 site controls panel stays unchanged; 104 keeps Reader Mode only.

Tore also confirmed on 2026-12-28, in chat: Translate shows only while Vivaldi offers it, with no
placeholder, and the other icons never move; the module option `translate` is on by default; Copy link
copies the active tab's address rather than the text being typed, confirms it, and neither closes the
address nor takes its focus.

## References

- Tore's message and screenshot of 2026-12-28.
- `src/modules/addressactions/popups/AddressEditInfoButton.ts`, `popups/AddressEditPopupWindow.ts`,
  `panel/TranslatePageAction.ts`, `NativePageButtons.ts`.
- `src/styles/address-actions.scss`, `src/styles/site-controls.scss`.
