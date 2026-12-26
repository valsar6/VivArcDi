# 085 A VivArcDi Settings button in the panel bar

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Decision | Tore, 2026-12-02: proposal A, "current wave" |
| Approved | Tore, 2026-12-02 (in chat) |
| Amended | Tore, 2026-12-02 (in chat, after the lab): the button hangs in the panel bar's icon toolbar (`#panels #switch .toolbar-panel`), not directly in `#panels`, and fits its 40 px; AC-19 reads the toolbar |
| Amended | Tore, 2026-12-06 (in chat, after the lab measured no rebuild): AC-22 passes when the lab does not rebuild the panel bar (Q-5) |
| Amended | Tore, 2026-12-08 (with [097 Single-column sidebar](../097-single-column-sidebar/spec.md)): the button shows where the panel bar does, since 097 hides the bar with the tab bar at the left or right, and it is not drawn in a private window; FR-9 and FR-15 say so, and AC-19 to AC-22 say where the bar shows |
| Amended | 2026-12-26: the popover stays inside the window when it asks for the confirmation (FR-16, FR-17, AC-24 to AC-26). See [the amendment](#amendment-of-2026-12-26-the-confirmation-stays-inside-the-window). The placement was approved by Tore on 2026-12-26 (in chat); the double click (FR-17, AC-25) awaits approval |
| Related | [074 Toolbar waves](../074-toolbar-waves/spec.md); [075 VivArcDi Settings](../075-settings-page/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi Settings has one entry point today: the shortcut `Mod+Alt+,` of
[075](../075-settings-page/spec.md). Tore wants a visible call to action in the interface. A VivArcDi
section inside Vivaldi's own settings tab is not feasible: `chrome://settings` exposes no extension
point to third parties, `settingsPrivate` is a privileged Chromium API, scripting `chrome://` is
refused, and its DOM lives in another process from `window.html` (re-verified 2026-12-02 on the
installed Vivaldi 8.3.4191.52, and measured by the spike of 075 on 8.3.4191.47). The fallback the
owner approved, which [075](../075-settings-page/spec.md) Q-2 already anticipated as "a panel bar
button later", is one button at the bottom of Vivaldi's panel bar. It shows the icon of the current
toolbar wave of [074](../074-toolbar-waves/spec.md); a click opens the page, and a small caret opens
the four waves for a one-click choice.

## User stories

- **US-1.** As a user, I want a visible way into VivArcDi Settings, so that I do not have to remember
  a keyboard shortcut.
- **US-2.** As a user who chose a wave, I want the panel bar button to show which one is current, so
  that the interface tells me the state at a glance.
- **US-3.** As a user, I want to switch between the four waves from the panel bar, with the same
  confirmation as the settings page, so that a layout change is one click away.
- **US-4.** As a keyboard user, I want the button and its wave list reachable and operable without a
  pointer, with focus returned where I was, so that the CTA is not a mouse-only feature.
- **US-5.** As the maintainer, I want the button to survive Vivaldi re-rendering the panel bar and to
  read the waves through the published service, so that a Vivaldi update does not remove it and the
  two modules stay independent.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| A user opens VivArcDi Settings | Presses `Mod+Alt+,`; the `shortcut` option can change it | `src/modules/settingspage/SettingsPage.ts:30-37`, `src/modules/settingspage/SettingsPageOptions.ts:7-9` |
| The page cannot be opened | One `warn` line and the notice `VivArcDi Settings cannot be opened` | `src/modules/settingspage/SettingsOpener.ts:5,34-44` |
| A user chooses a wave | Opens the page and its Tab bar section, four cards | [075](../075-settings-page/spec.md), `src/settings/sections/WavesSection.ts` |
| The waves service | Published as `globalThis[Symbol.for('vivarcdi.waves')]`; read by the window's `WavesBridge` for the page over `chrome.runtime`; no window control reads it directly | `src/modules/toolbarwaves/ToolbarWaves.ts:47-54`, `src/modules/settingspage/WavesBridge.ts:9,49` |
| The panel bar | Vivaldi's vertical strip; VivArcDi already presses its buttons through `PanelBar` | `src/modules/favorites/panels/PanelBar.ts` |
| The selector catalog | Names the panel buttons under `#panels` but not `#panels` itself; `8.1` is the only catalog and stands in for 8.3 | `src/selectors/8.1.json:37,40`, `src/selectors/index.json`, `src/core/dom/SelectorCatalog.ts:48-53` |
| A VivArcDi section in Vivaldi's settings | Not possible (Summary) | spike of 075, measured 2026-12-02 |

### After

**The button.** One button at the end of the panel bar's icon toolbar (`#panels #switch .toolbar-panel`), in a container marked
`data-vivarcdi-settings-button`. It shows the icon of the current wave (`still-water`, `ripple`,
`swell`, `breaking-wave` from the service's `waves`), drawn with the wave icons of
[074](../074-toolbar-waves/spec.md) (`src/modules/toolbarwaves/WaveIcons.ts:6-11`); with no current
wave it shows one neutral wave mark. Its tooltip and accessible name are "VivArcDi Settings".

**Click.** A click on the button, and Enter or Space while it has focus, open the page exactly as the
shortcut does: the same `SettingsOpener` (`src/modules/settingspage/SettingsOpener.ts:34-44`), one tab
per activation, the same `OPEN_FAILED_TEXT` notice and `warn` line on failure. The button adds no
second way to create a tab.

**The caret and the popover.** A small caret sits at the edge of the button, drawn on hover and focus
and always present for the keyboard. It is its own focusable control, named "Choose a toolbar wave",
and it opens a popover anchored to the button:

- One row per wave, in the order the service returns them, which is the order of the settings page:
  Still water, Ripple, Swell, Breaking wave. Each row has the wave icon, its Italian name
  (`Specchio d'acqua`, `Increspatura`, `Flutto`, `Cavallone`, the data of 074, not a translation of
  this page), and a small preview with the measured structure of 074: the rows above the tab strip, a
  block for the page, the rows below, the shape the page draws in `PreviewDrawing.ts:8-32`.
- A check on the current wave only.
- A footer entry "Open VivArcDi Settings…" that opens the page through the same opener.
- Choosing a wave applies it at once through the service's `choose(id, {confirmed})`. When
  `needsConfirmation()` is true, the popover shows the settings page's text and button before calling
  choose: `Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.`
  and `Replace my buttons` (`src/settings/sections/WavesSection.ts:9,67-76`).
- After a successful choice the popover closes and focus returns to the button; the button icon and
  the check follow `onChange` with no reload. A refusal or an error keeps the popover open and shows
  the readable message, as the page does.

**Keyboard and focus.** Arrow keys move between the rows, Enter chooses the focused row, Escape closes
the popover and returns focus to the button. An outside click closes it and does not open the page.
The caret, the rows and the footer are in the tab order; the focus ring is visible.

**Without the waves service.** When `Symbol.for('vivarcdi.waves')` is not published (the
toolbar-waves module is disabled or did not start, or the window is private, where
[074](../074-toolbar-waves/spec.md) does not start), the main button still opens the page, the caret
is not drawn, and the container carries an accessible reason for its absence. No notice, no dialog,
no error.

**Repairs and positions.** Vivaldi rebuilds the panel bar; the button is kept with the project's
`KeptElement` (`src/core/dom/KeptElement.ts:32-80`) and one `FrameTask`, watching a node that outlives
the rebuild (`#browser`), as the incident of 2026-11-11 teaches
(`docs/incidents/2026-11-11-sidebar-sections-lost.md`). The button keys on `#panels`, not on the tab
bar position: it is drawn in every tab bar position and while the panel bar is collapsed or expanded
where Vivaldi keeps `#panels` in the DOM; when Vivaldi removes the bar, the button goes with it, and it
returns with the bar.

**Theme and option.** The styles read Vivaldi's variables with fallback values, light and dark. The
CTA is a `settings-page` option `button`, `true` by default, in `config.json` next to `shortcut`; with
it off no button is drawn and the shortcut keeps working.

**Measured and not measured.** Verified on 2026-12-02 on the installed Vivaldi 8.3.4191.52: the panel
bar is `#panels`, its buttons are `button[data-name="..."]`, and a VivArcDi section in
`chrome://settings` is not possible. Not yet measured: whether `#panels` is a flex column that keeps
the last child at the bottom without a spacer, where the popover fits for every tab bar position, and
how Vivaldi rebuilds the bar on a layout change. The verification plan measures them.

### Design direction

The design will decide the details; these directions are part of the decision:

- **Placement.** Extend the existing `settings-page` module (`src/modules/settingspage/`) with a
  sibling collaborator, `SettingsButton`, and `WavePicker` for the popover, started and stopped by the
  module. The module already owns opening the page, so no new module is registered.
- **Service, not import.** The button reads the service with `Reflect.get(globalThis,
  WAVES_SERVICE_KEY)` using the `WavesService` interface already in `WavesBridge.ts:9-18`, and does
  not import `modules/toolbarwaves` (the layer rule of [034](../034-module-boundaries/spec.md) and
  the rule of [035](../035-core-layout/spec.md)).
- **Selector.** Add the panel bar container to `src/selectors/8.1.json`, for example
  `panelBar: "#panels"`. The module asks the catalog, as `PanelBar.of` does
  (`src/modules/favorites/panels/PanelBar.ts:37-47`); when the name is missing it logs one warning and
  draws nothing.
- **Style.** One new `src/styles/settings-button.scss`, added to the `styles` list of
  `src/config.json:2-25`, reading `_tokens.scss`, whose `$panels` (`src/styles/_vivaldi.scss:7`)
  supplies the Vivaldi name, with no literal Vivaldi class
  ([070](../070-vivaldi-coupling-guards/spec.md)).
- **Preview.** The popover draws the `PreviewShape` the service already serves
  (`src/modules/settingspage/bridge/WavesProtocol.ts:15-21`). Whether the tiny drawing is shared with
  the page's `PreviewDrawing` or written in the module, it adds no import from `src/settings/`.

## Requirements

### Functional

- **FR-1.** The `settings-page` module draws one button in the panel bar when its `button` option is
  on and the selector catalog names the panel bar; otherwise it draws none.
- **FR-2.** The button is the last child of the panel bar container and is kept there when Vivaldi
  replaces the container, with `KeptElement` and one `FrameTask` watching a stable root.
- **FR-3.** A click on the button, and Enter or Space while it has focus, open the page through the
  existing `SettingsOpener`, once per activation, with the existing `OPEN_FAILED_TEXT` notice and
  warning on failure.
- **FR-4.** The button shows the icon of the current wave, fetched from the published service; with no
  current wave it shows one neutral wave mark.
- **FR-5.** The caret is a focusable control that opens a popover anchored to the button; the popover
  lists the four waves in the order of the settings page, each with icon, Italian name and preview,
  and marks the current one only.
- **FR-6.** Choosing a wave calls the service's `choose(id, {confirmed})`; when `needsConfirmation()`
  is true the popover asks first with the text and the button of the settings page.
- **FR-7.** The button icon and the check follow `onChange` without a reload; when the current wave
  becomes null the neutral mark returns.
- **FR-8.** Arrow keys move between rows, Enter chooses, Escape and an outside click close the
  popover, and focus returns to the button; an outside click does not open the page.
- **FR-9.** When the service is not published the main button still opens the page, the caret is not
  drawn and the container states why accessibly; no notice or dialog appears. This holds in a normal
  window; in a private window there is no button (FR-15).
- **FR-10.** DOM marks are `data-vivarcdi-*` attributes, not classes; Vivaldi selectors come only from
  the catalog; the panel bar container name is added to the catalog.
- **FR-11.** When the catalog lacks the panel bar name, or the panel bar is absent, the module logs at
  most one warning, draws no button and never blocks the rest of the payload.
- **FR-12.** The `settings-page` module reads the waves service through
  `Symbol.for('vivarcdi.waves')` and does not import `modules/toolbarwaves`.
- **FR-13.** The styles are one new SCSS file added to `src/config.json`, with light and dark taken
  from Vivaldi's variables and fallbacks.
- **FR-14.** The `settings-page` options gain `button` (boolean, `true` by default), read from
  `config.json`; with it off no button is drawn and the shortcut still works.
- **FR-15.** In a private window no button is drawn; the page still opens from the shortcut, and the
  waves choice is unavailable because the service is not published, which FR-9 covers. The button
  and the popover work in a normal window wherever the panel bar shows, which with
  [097](../097-single-column-sidebar/spec.md) on is a tab bar at the top, at the bottom or hidden.

### Non-functional

- **NFR-1.** A missing selector, a missing service or a failed open costs one warning at most and
  never throws into the boot.
- **NFR-2.** No polling: `KeptElement`, one `FrameTask`, one observer on a stable root; the checks are
  one `querySelector` and one child comparison per frame at most.
- **NFR-3.** Keyboard access, focus ring and accessible names as FR-5 and FR-8; the caret is never
  hover-only.
- **NFR-4.** No new stored value and no write beyond the wave choice that 074 performs; the button
  stores nothing.
- **NFR-5.** The style takes every color from Vivaldi's variables with a fallback and adds no literal
  Vivaldi class ([070](../070-vivaldi-coupling-guards/spec.md)).
- **NFR-6.** Same behavior on macOS and Debian.
- **NFR-7.** Ships on a `features/` branch with a minor version change
  ([006](../006-versioning-and-releases/spec.md)), after the waves service of 074 is in `main`.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). `auto` names a test, `live` a scenario of
[046](../046-live-verification/spec.md), `manual` a step Tore performs. Each check is written red
before the code.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the settings-page module starts with the panel bar selector and the `button` option on, THE module SHALL place exactly one button at the end of the panel bar | auto: `adds one settings button to the panel bar` |
| AC-2 | WHEN Vivaldi replaces the panel bar element, THE module SHALL put the button back at the end of the new one | auto: `puts the settings button back when Vivaldi replaces the panel bar` |
| AC-3 | WHEN the user clicks the button, THE module SHALL open the page through the settings opener once and SHALL create no tab by another path | auto: `opens the page through the settings opener from a click` |
| AC-4 | WHEN the button has focus and the user presses Enter or Space, THE module SHALL open the page as a click does | auto: `opens the page from the keyboard on enter and space` |
| AC-5 | IF the tab cannot be created, THEN THE module SHALL log one warning and show `OPEN_FAILED_TEXT` | auto: `reports a failed open with the existing notice` |
| AC-6 | WHILE a wave is current, THE button SHALL show its icon; WHILE none is current, THE button SHALL show the neutral wave mark | auto: `shows the icon of the current wave and the neutral mark without one` |
| AC-7 | WHEN the caret is activated, THE popover SHALL list Still water, Ripple, Swell and Breaking wave in that order with icon, Italian name and preview, and SHALL mark the current one only | auto: `lists the four waves in order with the current one checked` |
| AC-8 | WHEN the user chooses a row while `needsConfirmation()` is false, THE module SHALL call the service's `choose` with that id and `confirmed: false` | auto: `applies a wave through the service without a confirmation` |
| AC-9 | WHEN the user chooses a row while `needsConfirmation()` is true, THE popover SHALL show the confirmation text and button of the settings page, and THE module SHALL call `choose` with `confirmed: true` only after the user confirms | auto: `asks before replacing custom lists in the popover` |
| AC-10 | WHEN the service reports a new current wave, THE button icon and the check SHALL follow without a reload, and SHALL show the neutral mark when it becomes null | auto: `follows the current wave without a reload` |
| AC-11 | IF the waves service is not published, THEN THE button SHALL still open the page, THE caret SHALL be hidden with an accessible reason, and no notice SHALL appear | auto: `opens the page without the caret when the waves service is absent` |
| AC-12 | WHILE the popover is open, arrow keys SHALL move the focus between rows, Enter SHALL choose the focused row, Escape SHALL close the popover, and focus SHALL return to the button | auto: `moves with the arrow keys, chooses with enter and closes on escape` |
| AC-13 | WHEN the user clicks outside the popover, THE popover SHALL close and SHALL NOT open the page | auto: `an outside click closes the popover` |
| AC-14 | THE stylesheet SHALL take every color of the button, the caret and the popover from Vivaldi's variables with a fallback, in light and dark | auto: `takes the button colors from Vivaldi's variables` |
| AC-15 | THE caret SHALL be drawn on hover and on focus and SHALL always be present for the keyboard | auto: `shows the caret on hover and focus and always to the keyboard` |
| AC-16 | IF the catalog lacks the panel bar name, THEN THE module SHALL log one warning, draw no button and leave the rest of the payload working | auto: `draws no settings button without the panel bar selector` |
| AC-17 | THE settings-page module SHALL read the waves service through `Symbol.for('vivarcdi.waves')` and SHALL NOT import the toolbar-waves module | auto: `reads the waves service without importing its module` |
| AC-18 | WHERE the `button` option is off, THE module SHALL draw no button and change nothing else | auto: `draws no settings button when its option is off` |
| AC-19 | WHERE the panel bar shows, WHEN the payload runs in a lab Vivaldi with a wave current, THE panel bar SHALL show the VivArcDi button with the icon of that wave | live: `the panel bar shows the VivArcDi settings button` |
| AC-20 | WHERE the panel bar shows, WHEN a script clicks the button in the lab, THE VivArcDi Settings page SHALL open | live: `the panel bar button opens the VivArcDi Settings page` |
| AC-21 | WHERE the panel bar shows, WHEN a script opens the caret and chooses a wave, THE lab toolbar lists SHALL change to that wave and THE button SHALL show its icon | live: `the caret applies a wave from the panel bar` |
| AC-22 | WHERE the panel bar shows, WHEN the lab changes the layout of the tab bar or of the panels, THE button SHALL still be in the panel bar without a reload, WHETHER OR NOT Vivaldi replaced the panel bar | live: `the settings button survives a panel bar rebuild` |
| AC-23 | WHEN Tore looks at the button, the caret and the popover in light and dark on macOS and Debian, they SHALL look like part of Vivaldi's panel bar and the four waves SHALL be legible | manual |

AC-23 is the only `manual` criterion: whether the CTA looks like part of Vivaldi cannot be asserted
by a test; the structure and the colors are covered by AC-7, AC-14 and AC-15. AC-22 is the live
counterpart of AC-2. AC-19 to AC-21 need the waves service, which the lab has when the toolbar lists
are writable. With [097](../097-single-column-sidebar/spec.md) on, the panel bar shows only with the
tab bar at the top, at the bottom or hidden, and a private window draws no button (FR-9, FR-15); the
scenarios of AC-19 to AC-22 put the tab bar at the top, and AC-22 moves it between the top and the
bottom.

The checklist Tore runs on macOS and Debian for AC-23: the button sits at the end of the panel bar's icon toolbar
and looks like its other buttons; the caret appears on hover and is reachable with the keyboard; the
popover opens beside the button, inside the window, with the four Italian names and previews legible
in the light and in the dark theme; the check marks the current wave.

## Amendment of 2026-12-26: the confirmation stays inside the window

Found by the live lab in runs
[51958897087](https://github.com/valsar6/VivArcDi/actions/runs/51958897087) (8.4.4255.6) and
[51958901521](https://github.com/valsar6/VivArcDi/actions/runs/51958901521) (8.3.4191.64). The popover is placed
once, when it opens. Beside the button at the bottom of the panel bar it ends 8 px above the edge of the window,
so when the confirmation makes it taller the button `Replace my buttons` lands below the edge, where no pointer
reaches it.

Placing the popover again moves its content up by the height of the message, and that can put the confirmation
under the pointer that has just pressed the last row. A double click on that row would then replace the user's
buttons without a question, so the second click must not count.

### Requirements

- **FR-16.** WHEN the popover shows the confirmation or a message, THE popover SHALL be placed again by the rule
  of Q-2, so that all of it is inside the window.
- **FR-17.** THE confirmation button SHALL ignore the second click of a double click.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-24 | WHEN the popover opened near the bottom of the window shows the confirmation or the message of a refused choice, THE popover SHALL end inside the window | auto: `the popover stays inside the window when it shows the confirmation or a message` |
| AC-25 | WHEN the confirmation button gets the second click of a double click, THE module SHALL NOT call `choose`, and WHEN it gets a single click, THE module SHALL call it with `confirmed: true` | auto: `the second click of a double click does not confirm` |
| AC-26 | WHERE the panel bar shows and the toolbar lists match no wave, WHEN a script opens the caret, chooses a wave and clicks the confirmation, THE popover SHALL be inside the window and THE wave SHALL be applied | live: `the wave popover keeps its confirmation inside the window` |

## Verification plan

Tore wants the work test-first. Before any code, the `auto` tests are written and seen red. The four
`live` scenarios are written and run red on a lab profile, then turn green with the code:

1. The panel bar shows the button, and the button keeps the icon of the chosen wave (AC-19).
2. A click on the button opens the page (AC-20).
3. The caret opens the popover and a row applies its wave (AC-21).
4. A layout change that makes Vivaldi rebuild the panel bar leaves the button in place (AC-22).

Not measured yet, and settled by the design and the scenarios: the place of the button in `#panels`
without a spacer, and the place and size of the popover for every tab bar position. If scenario 4
shows that the bar is not rebuilt by a layout change the lab can trigger, the scenario records that
and AC-2 stays the only proof.

## Out of scope

- A VivArcDi section inside Vivaldi's own settings tab: not feasible (Summary).
- A second implementation of opening the page, a command, or a change to the shortcut.
- The page's sections and their contents ([075](../075-settings-page/spec.md)), including the wave
  cards.
- The wave layouts, their lists and the marker ([074](../074-toolbar-waves/spec.md)), and the compact
  Breaking wave ([076](../076-compact-breaking-wave/spec.md)).
- A button in the tab bar, the address bar or the status bar.
- The application icon ([079](../079-app-icon/spec.md)) and the neutral mark beyond the one drawing
  this spec adds.
- New stored values, syncing the choice, translations: the UI text is English and the Italian wave
  names are 074's data.
- A settings section or a way for another module to add a CTA to the panel bar.

## Open questions

- [x] **Q-1. Is the caret its own focusable button or part of the main button?** Recommendation: its
  own `button`, named "Choose a toolbar wave", with `aria-haspopup` and `aria-expanded`, after the
  main button; the main button stays a plain button that opens the page. A hover-revealed caret alone
  would make the waves mouse-only, which US-4 rejects.
  Answered (Tore, 2026-12-02): approved with the recommendation.

- [x] **Q-2. Where does the popover open?** Recommendation: to the right of the panel bar button,
  vertically centered on it, and kept inside the window with `getBoundingClientRect`; the design
  measures it for every tab bar position.
  Answered (Tore, 2026-12-02): approved with the recommendation.

- [x] **Q-3. What happens after a successful choice?** Recommendation: the popover closes and focus
  returns to the button, because applying a wave moves the toolbar around the user; the check is
  visible on the next open. A refusal or a failure keeps it open with the message.
  Answered (Tore, 2026-12-02): approved with the recommendation.

- [x] **Q-4. What is the neutral mark?** Recommendation: one flat wave line in `currentColor`,
  distinct from the four wave icons, drawn in the payload; Tore approves it by eye in the manual
  checklist.
  Answered (Tore, 2026-12-02): approved with the recommendation.

- [x] **Q-5. What AC-22 asserts when the lab cannot rebuild the panel bar.** Measured on 2026-12-06 on
  Vivaldi 8.3.4191.52 in the lab: moving the tab bar (`vivaldi.tabs.bar.position`) and moving the panels
  (`vivaldi.panels.position`) leave `#panels`, `#panels #switch` and `.toolbar-panel` the same nodes,
  with no child added or removed, and the button stays. The scenario therefore failed on every watch run
  with "the lab did not rebuild the panel bar", a scenario flaw. Recommendation: AC-22 keeps the layout
  change and asserts that the button is in the panel bar afterwards; when the node is the same it
  passes (the report line has no field for a note, so the scenario's comment and this answer say that
  the lab did not rebuild the bar), and AC-2 stays the only proof of the put-back, as the spec already
  accepts. A scenario that does see a rebuild still checks the button
  in the new bar.
  Answered (Tore, 2026-12-06): approved with the recommendation.

## References

- CTA mockup of 2026-12-02, section "Proposta A, onda corrente" (a static file, not in the
  repository).
- [074 Toolbar waves](../074-toolbar-waves/spec.md): the waves, their icons, their data and the
  service.
- [075 VivArcDi Settings](../075-settings-page/spec.md): the page, its shortcut and Q-2, which
  anticipated this button.
- [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md): the bottom row the panel bar
  button must not compete with.
- [070 Guards for the two couplings to Vivaldi's interface](../070-vivaldi-coupling-guards/spec.md):
  the selectors and the Vivaldi names of the styles.
- [034 Module boundaries](../034-module-boundaries/spec.md),
  [035 Core layout](../035-core-layout/spec.md): the layer rules.
- [036 Module options](../036-module-options/spec.md), [037 Versioned storage](../037-versioned-storage/spec.md),
  [039 Boot self-check](../039-boot-self-check/spec.md), [041 Write outcome](../041-write-outcome/spec.md),
  [046 Live verification](../046-live-verification/spec.md),
  [006 Versioning and releases](../006-versioning-and-releases/spec.md).
- [Incident of 2026-11-11: sections lost after a sidebar layout change](../../docs/incidents/2026-11-11-sidebar-sections-lost.md).
- `src/modules/settingspage/`, `src/modules/toolbarwaves/WaveIcons.ts`,
  `src/modules/favorites/panels/PanelBar.ts`, `src/core/dom/KeptElement.ts`,
  `src/core/support/FrameTask.ts`, `src/selectors/8.1.json`, `src/config.json`,
  `src/styles/_tokens.scss`, `src/styles/_vivaldi.scss`.

