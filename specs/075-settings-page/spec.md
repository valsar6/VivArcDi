# 075 VivArcDi Settings

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-28 (in chat) |
| Amended | 2026-11-29, confirmed by Tore: switches instead of checkboxes, grouped cards with feature icons, an Icon section (display only); AC-32 to AC-38, FR-17 to FR-22, T20 to T22. Criteria and test names that existed are kept |
| Amendment | 2026-12-04, [089](../089-website-appearance/spec.md): the allow-list of FR-13 also holds `vivaldi.PreferredColorScheme` |
| Amendment | Q-13 (the shortcut from a web page), 2026-12-05: **approved by Tore, 2026-12-05**. See [Amendment Q-13](#amendment-q-13-the-shortcut-works-while-a-web-page-has-the-focus). |
| Amendment | 2026-12-30, [124](../124-settings-gallery/spec.md#what-changes-in-075): the layout and the colors of the page. It replaces FR-1, FR-2, FR-19, AC-2, AC-7, AC-18, AC-35, AC-38 and AC-39 |
| Related | [074 Toolbar waves](../074-toolbar-waves/spec.md) (a sibling Draft: it defines the tab bar section); [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md) (a separate Draft); 079 Application icon (a separate Draft, not in this branch: it applies the icon, see Out of scope) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi has no place of its own in the interface. Its options live in `src/config.json`, its themes
are chosen with `theme apply` on the command line (029, 051), and a problem leaves one console line
(039). Tore wants a **VivArcDi Settings** page that lives inside Vivaldi and looks like Vivaldi's own
settings pages: uppercase section headings with a rule, a short description, cards with a preview and
a name below them and a check mark on the chosen one, and on/off options with a gray explanation (as in
Vivaldi's "Layout presets" and "Page appearance"). **Amendment of 2026-11-29 (Tore):** the on/off options are drawn as **switches** like Arc's settings, not checkboxes; rows are grouped in rounded cards; and a small Icon section shows the application icons. The mockup's checkboxes are superseded by this. Mockup: section "Pagina Impostazioni VivArcDi" of
<https://claude.ai/artifact/1GZq7xVP3D6H8MKnRmXyuG>; only the tab bar section is defined, the other
entries are examples.

The page is the home of five sections:

- **Tab bar**: a switch "Show only the icon of the workspace" (Italian: "Mostra solo l'icona dello spazio di lavoro"), and the four wave layouts of [074](../074-toolbar-waves/spec.md), as four cards, in this order,
  from no effect to the most customized interface: Still water (Specchio d'acqua), Ripple
  (Increspatura), Swell (Flutto), Breaking wave (Cavallone). The four icons are approved by Tore.
- **Themes**: the VivArcDi themes of [028](../028-arc-sidebar-look/spec.md),
  [029](../029-arc-light-theme/spec.md) and [051](../051-more-themes/spec.md).
- **Features**: every module of `config.json`, switchable ([036](../036-module-options/spec.md)), each row with a small colored icon.
- **Icon**: the VivArcDi application icons as radio cards; for now it only tells the command that applies the chosen one (079 applies it, out of scope).
- **Troubleshooting**: a copyable diagnostic from the boot self-check
  ([039](../039-boot-self-check/spec.md)) and a way to report a problem.

This spec defines the shell of the page and what every section must satisfy. It does not define the
content of any section beyond the tab bar section, which 074 owns.

**Spike results (lab Vivaldi 8.3.4191.47, 2026-11-28).**

- Vivaldi's settings tab is `chrome://settings/` (element `<settings-ui>`, with a shadow root);
  `vivaldi://settings` opens it too. The form `chrome-extension://<id>/components/settings/settings.html`
  does not exist in the lab.
- Inside that tab `vivaldi.prefs` does not exist (only `vivaldi.themePrivate`).
  `chrome.scripting.executeScript` is refused ("Extension manifest must request permission to access
  this host") and `chrome.tabs.executeScript` does not exist. `webview.executeScript` worked only when
  the tab was opened as `chrome://settings/`, never with `vivaldi://settings` (3 of 3, cause unknown).
- Pages shipped in Vivaldi's resources (welcome, private-intro, mail, devtools) open as normal tabs with
  `chrome.tabs.create({url: 'chrome-extension://<id>/<path>'})` and have `chrome`, `chrome.tabs`,
  `chrome.storage`, `vivaldi` and `vivaldi.prefs`.
- A new file under `vivarcdi/` is **not proven**: the lab copy has no `vivarcdi` folder (its payload is
  served from 127.0.0.1 and injected through CDP), and adding a file to the lab copy breaks its code
  signature.
- Read in the code: `scripts/build.mjs` (`StaticAssets`, line 167) copies only `.json` files from
  `src/` to `dist/`, so a `.html` file is not built today; `PayloadDeployer.deploy`
  (`installer/vivarcdi/payload.py`) copies the whole `dist/` folder with `copytree`, so any file the
  build puts there is installed.

Adding a section to Vivaldi's settings tab (option A of [Q-1](#open-questions)) is therefore fragile.
Option B needs two proofs, listed in Q-1.

## User stories

- **US-1.** As a user, I want one page inside Vivaldi where I choose how VivArcDi looks and which
  features are on, so that I never edit `config.json` or type a command.
- **US-2.** As a user, I want the page to look like Vivaldi's own settings, in light and dark, so that
  it feels part of the browser.
- **US-3.** As a user with a problem, I want to copy a diagnostic and know where to report it, so that
  a bug report starts from facts.
- **US-4.** As a developer of a module, I want to add a section to the page by registering it, so
  that the page does not change each time a feature gains an option.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| A user turns a module off | Edits `enabled` in the deployed `config.json`; the next reinstall can overwrite it | `src/config.json`, `src/core/boot/VivArcDi.ts` (reads `config.json` at boot) |
| A user changes the theme | Runs `theme apply` in a terminal; the installer writes Vivaldi's preferences | `installer/vivarcdi/theme.py`, specs 029 and 051 |
| The workspace switcher shows the icon and the name | Vivaldi has a native preference, `vivaldi.workspaces.button.show_name` (boolean, default `true`), but Vivaldi 8.3 honours it only when the tab bar is top or bottom: a `WorkspaceButton` in a tab bar toolbar always shows its name while the tab bar is left or right (`getShowName = inTabbar ? Boolean(pref \|\| isVertical()) : pref`), and its own menu entry is disabled there (spike, `vivaldi.tabs.bar.position`). VivArcDi has no control for it | none |
| A user picks a tab bar layout | Not possible: no setting exists (074 adds the service `globalThis[Symbol.for('vivarcdi.waves')]` with `{waves, current, needsConfirmation, choose, onChange}`, and marks `body` with `data-vivarcdi-wave`) | none yet |
| A user asks "why is it half working" | Reads the console summary line `VivArcDi:boot` | spec 039 |
| The payload reads preferences | Only reads, and follows changes; has no method that writes | `src/core/browser/BrowserPrefs.ts` |
| The payload stores its own data | `PersistentStorage` over `chrome.storage.local`, under `vivarcdi.*` keys, versioned and with a write outcome | specs 037 and 041 |
| The payload runs | Only in `window.html`, loaded by `vivarcdi/loader.js`; page scripts run in web pages | `src/loader.ts`, `installer/vivarcdi/window_patch.py`, `src/page/` (038) |

### After

**The page.** A page titled "VivArcDi Settings" that Vivaldi's user opens from one entry point
([Q-2](#open-questions)). It has a navigation list on the left and the sections on the right, in the
layout of Vivaldi's settings. Section headings are uppercase with a rule below; each has a short
description. Choices that exclude each other are **cards** (a preview, the name below, a check mark on
the chosen one); independent choices are **switches** (an iOS-style toggle at the right of the row, the label and the gray italic explanation at the left, as in Arc's settings). Rows are grouped: each group is one **rounded card** with a hairline between its rows, and the group has no heading of its own beyond the section's. A row of the Features section may carry a small **icon in a rounded colored square** at its left; the color follows the group of the module (sidebar, address bar, tabs and so on). Colors, type and
spacing follow Vivaldi's own, in the light and in the dark theme ([Q-5](#open-questions)).

**The workspace icon option.** The Tab bar section also holds one switch (a
label and a gray italic explanation line under it, the toggle at the right, in the card of the Tab bar section): **Show only the icon of the
workspace** (Italian: Mostra solo l'icona dello spazio di lavoro), explained as "The workspace button
shows its icon without the name." It is **independent of the waves** of 074 and of
[076](../076-compact-breaking-wave/spec.md): no wave sets it and none reads it. Checked writes
`vivaldi.workspaces.button.show_name` as `false`; unchecked writes `true`; opening the page reads the
current value. The preference stays Vivaldi's, so Vivaldi's own settings and the page always agree
(Q-8), **and VivArcDi's own CSS enforces it** (Q-9, Tore, 2026-11-28): because Vivaldi ignores the
preference while the tab bar is left or right, a small module marks the window's `body` while the
preference is `false`, and a stylesheet hides the label of `button[data-name="WorkspaceButton"]`
(`.button-title`) under that marker, **whatever the tab bar position**. With the tab bar top or bottom,
Vivaldi and our rule hide the same label, and nothing doubles. The switch is **enabled in every tab
bar position**; it is never disabled for the position of the tab bar. The mark follows the preference
at once, with no reload, also when the preference is changed in Vivaldi's own settings. Rule 076 sets
under `body[data-vivarcdi-wave="breaking-wave"]` (label hidden whatever the option says) is separate and
stays as it is. The page reaches the preference through a `chrome.runtime` channel (the page has no
`window.opener`, so no `postMessage`), the same as the waves, generalised to **window preferences** with
an allow-list of the keys the page may read and write; today it holds only this key. In a private
window the switch shows the value and is disabled. When the preference or `set` is unavailable, the switch is
disabled with its reason.

**The Icon section.** It shows the application icons VivArcDi ships (the list is data of the page, one entry per icon: id, name, an image of the icon) as **radio cards**, in the way of Arc's Icon pane: a card per icon, the name below, a check mark on the chosen one. Choosing a card applies nothing and stores nothing: the section shows, under the cards, the one command the user runs to apply that icon, with a **Copy** button. Applying the icon (the installer, the macOS and Debian ways, restoring the default) is **spec 079**, a separate Draft; this spec only prepares the place. Until 079 is Approved, the command text is a placeholder constant of the section (Q-10).

**Sections as a registry.** The page knows no section by name. Each section is an object that gives an
id, a title, a description and a way to draw itself and to read and write its choice. The four sections
register themselves; a module that wants a section registers one the same way
([Q-4](#open-questions)).

**Choices.** A choice is saved when made, with no Save button, and applies without a restart where the
feature allows it. Where a choice is stored depends on what it controls ([Q-3](#open-questions)): the
tab bar layout and the feature switches are VivArcDi's own; the theme is Vivaldi's, and today the
installer writes it.

**Private windows.** The page changes no stored choice from a private window, in line with
`privateWindows = 'never'` of modules that store data. There it shows the current choices and says
that changes are off.

**When the page cannot be reached.** If the page cannot be opened or loaded, VivArcDi starts and works
as today with the choices already stored, one `warn` line is logged, and the entry point is hidden or
shows one notice (041) instead of a blank tab. No section throws into another.

**Tests first.** Every acceptance criterion below has a named check that is written and seen red
before the code that makes it pass.

## Requirements

### Functional

- **FR-1.** (Replaced by [124](../124-settings-gallery/spec.md#what-changes-in-075).) A page "VivArcDi Settings" opens from one entry point and shows the sections in a
  navigation list and a content area.
- **FR-2.** (Replaced by [124](../124-settings-gallery/spec.md#what-changes-in-075).) The page draws headings, descriptions, cards and switches in the way of Vivaldi's own
  settings, in light and dark.
- **FR-3.** Sections are objects in a registry; the page draws whatever the registry holds, in
  registration order, and a module can add one.
- **FR-4.** The **Tab bar** section shows the four layouts of 074 as cards with a preview and a name, in the order Still water, Ripple, Swell, Breaking wave;
  who owns the previews is [Q-6](#open-questions); the choice and its effect are 074's. The page lives in
  another document than the window, so it reaches 074's service through a message bridge that 075
  owns (design, Waves bridge); when 074 does not publish its service, the section is absent.
- **FR-5.** The **Themes** section shows the VivArcDi themes of 051 as cards and marks the current one;
  it adds no new theme.
- **FR-6.** The **Features** section lists every module of `config.json` with a switch and its
  explanation, and writes its `enabled` option within the schema of 036.
- **FR-7.** The **Troubleshooting** section shows the diagnostic of the boot self-check of 039 in a
  box with a **Copy** button, and a **Report a problem** link.
- **FR-8.** A choice is saved when made and read back at the next start; a value that breaks its
  schema falls back to the default with a warning, as in 036.
- **FR-9.** In a private window no choice is written.
- **FR-10.** When the page cannot be reached, the rest of VivArcDi is unaffected (see After).
- **FR-11.** The **Tab bar** section holds the switch **Show only the icon of the workspace**, with a
  gray explanation, independent of the wave cards; it reads `vivaldi.workspaces.button.show_name`
  when the page opens and shows it checked when the value is `false`.
- **FR-12.** Turning the switch on writes `show_name` as `false`; turning it off writes `true`. Neither
  writes anything else, and the waves of 074 are untouched.
- **FR-13.** The page reads and writes window preferences only through the message bridge, which
  accepts a key only if it is on an allow-list; the list holds `vivaldi.workspaces.button.show_name`
  and nothing else.
- **FR-14.** In a private window the switch shows the value and is disabled, and the bridge refuses the
  write. When the preference or its `set` is unavailable, the switch is disabled and says why. The switch is
  never disabled because of the tab bar position.
- **FR-15.** While `vivaldi.workspaces.button.show_name` is `false`, the window's `body` carries the
  marker `data-vivarcdi-workspace-name="hidden"`; otherwise it carries none. The marker follows the
  preference without a reload, whoever changes it, and is removed when the module stops.
- **FR-16.** The stylesheet hides the label of `button[data-name="WorkspaceButton"]` (`.button-title`)
  only under that marker, whatever the tab bar position and whatever the wave, and never touches the
  icon, the accessible name or the tooltip. It does not read or set `data-vivarcdi-wave`, and 076's rule
  under `body[data-vivarcdi-wave="breaking-wave"]` is neither changed nor needed by it.
- **FR-17.** Every on/off choice of the page is a **switch** (`SwitchRow`): a row with the label, the
  explanation in italic faded text under it, and the toggle at the right. It is a button with
  `role="switch"` and `aria-checked`; a disabled switch keeps its state, ignores clicks and shows its
  reason in place of the explanation. No `input[type=checkbox]` remains on the page.
- **FR-18.** The rows of a section are grouped in **cards** (`SettingsCard`): one rounded card per
  group, a 1px hairline between rows, no line after the last. Choices that exclude each other stay
  `CardGroup` cards with a preview (the waves, the themes), as in FR-4 and FR-5.
- **FR-19.** (Replaced by [124](../124-settings-gallery/spec.md#what-changes-in-075).) Each row of the **Features** section carries a small icon in a rounded square. The color
  of the square follows the **group** of the module; the groups are data of the page (a table from
  module id to group, and from group to color), with a neutral color for a module the table does not
  know. A new module therefore needs no change in the widget.
- **FR-20.** The page has an **Icon** section, registered like the other four, with one radio card per
  application icon, the name below and a check mark on the chosen one only.
- **FR-21.** Choosing an icon card shows the command that applies that icon and a **Copy** button
  for it. It writes no choice, calls no preference and runs nothing. Applying the icon is 079.
- **FR-22.** The stylesheet draws the switch, the group card, the separator and the feature icon
  squares from Vivaldi's color variables with a fallback value, in light and dark (AC-7, AC-38).

### Non-functional

- **NFR-1.** A user who never opens the page sees no change and pays no cost at start beyond the entry
  point.
- **NFR-2.** The page works offline and loads nothing from the network.
- **NFR-3.** No new stored value is written without a version (037) and a write outcome (041); a failed
  save shows the notice of 041.
- **NFR-4.** The shell uses no Vivaldi class names that are not in the selector catalog for the
  running version (070); it reads colors from Vivaldi's own variables where they exist.
- **NFR-5.** Every section can be tested without Vivaldi, with the fakes of `tests/loader/fakes.ts`.
- **NFR-6.** Ships on a `features/` branch with a minor version change.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). `auto` names a unit test, `live` a scenario of
`npm run live` (spec 046), `manual` a step Tore performs. Each check is written red before the code.
The `live` checks wait for the spike of [Q-1](#open-questions); their scenarios are named now so the
red tests exist first.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the user uses the entry point, THE window SHALL open the page "VivArcDi Settings" | live: `opens the VivArcDi Settings page` |
| AC-2 | Superseded by [124](../124-settings-gallery/spec.md) AC-1 and AC-2: THE page SHALL list the registered sections in registration order, in the navigation and in the content | auto: `opens the settings on the look tab` |
| AC-3 | WHEN a module registers a section, THE page SHALL show it without a change to the page | auto: `shows a section registered by a module` |
| AC-4 | IF a section throws while drawing, THEN THE page SHALL show the others and one line naming the section in the console | auto: `keeps the other sections when one fails` |
| AC-5 | THE page SHALL draw a card choice with a preview, a name and a check mark on the chosen card only | auto: `marks only the chosen card` |
| AC-6 | THE page SHALL draw an on/off choice with its gray explanation (amended: as a switch, AC-32; the test keeps its name) | auto: `draws a checkbox with its explanation` |
| AC-7 | Superseded by [124](../124-settings-gallery/spec.md) AC-7 to AC-10: WHILE Vivaldi uses the dark theme, THE page SHALL use Vivaldi's dark colors, and the light ones otherwise; the stylesheet SHALL take every color of the headings, cards, switches, separators and feature icons from Vivaldi's variables with a fallback value, and use no hard-coded color outside the fallbacks and the group palette | live: `the settings page wears the colors of the window` |
| AC-8 | THE Tab bar section SHALL show four cards named, in this order, Still water, Ripple, Swell and Breaking wave | auto: `shows the four wave layouts as cards in order` |
| AC-9 | WHEN the user chooses a card of the Tab bar section, THE window SHALL store the choice and set `data-vivarcdi-wave` on the window's body to the chosen id, without a restart | live: `applies a wave layout from the settings page` |
| AC-10 | THE Themes section SHALL mark the current VivArcDi theme and list the five themes of 051 | auto: `marks the current theme among the five` |
| AC-11 | WHEN the user switches a module in the Features section, THE page SHALL write its `enabled` option, and SHALL leave every other option as it was | auto: `writes only the enabled option of a module` |
| AC-12 | THE Features section SHALL list every module of the registry with its switch and explanation | auto: `lists every module with a switch` |
| AC-13 | THE Troubleshooting section SHALL show the boot self-check summary and copy it on request | auto: `copies the boot diagnostic` |
| AC-14 | WHEN a choice is saved, THE next start SHALL read it back; a value that breaks its schema SHALL give the default and one warning | auto: `reads a saved choice back and falls back on a bad one` |
| AC-15 | WHILE the window is private, THE page SHALL show the choices and SHALL NOT write any | auto: `writes nothing in a private window` |
| AC-16 | IF the page cannot be reached, THEN THE window SHALL start as today, log one warning and show no blank tab | auto: `starts normally when the settings page is missing` |
| AC-17 | WHEN a save fails, THE page SHALL show the notice of 041 and keep the old choice drawn as chosen | auto: `shows the save notice and keeps the old choice` |
| AC-18 | Superseded by [124](../124-settings-gallery/spec.md) AC-7 and AC-15: WHEN Tore opens the page in light and in dark on macOS and Debian, THE page SHALL look like a section of Vivaldi's settings, with switches, grouped cards, feature icons and the Icon section drawn as described | live: `the settings page is readable on every theme` |
| AC-19 | THE build SHALL put the settings page file in `dist/`, and the installer SHALL copy it into the install's `vivarcdi/` folder | auto: `builds and installs the settings page file` |
| AC-20 | THE wave card previews SHALL follow the measured structure of 074: full-width rows for Workspace and NewTab, a horizontal group for the small buttons, flexible spacers, with `before` drawn above the page area and `after` below it | auto: `draws the previews with the measured structure` |
| AC-21 | WHEN Tore uses the entry point on his install, THE opened page SHALL have `vivaldi.prefs` and read and write a choice | manual |
| AC-22 | WHEN the page opens, THE Tab bar section SHALL show the switch "Show only the icon of the workspace" with its gray explanation, on when `show_name` is `false`, and enabled whatever the tab bar position | auto: `shows the workspace icon option from the current preference` |
| AC-23 | WHEN the user turns the switch on, THE page SHALL write `show_name` as `false`, and WHEN the user turns it off, as `true` | auto: `writes show_name from the workspace icon checkbox` |
| AC-24 | THE bridge SHALL read and write only the window preferences on its allow-list, and SHALL refuse any other key | auto: `allows only listed window preferences` |
| AC-25 | WHEN the workspace icon option changes, THE page SHALL NOT read, write or change the wave choice | auto: `leaves the waves alone when the workspace icon changes` |
| AC-26 | WHILE the window is private, THE bridge SHALL refuse a preference write and THE switch SHALL be disabled | auto: `writes no window preference in a private window` |
| AC-27 | IF the preference or its `set` is unavailable, THEN THE switch SHALL be disabled with its reason | auto: `disables the workspace icon option when preferences cannot be set` |
| AC-28 | WHEN `show_name` is `false`, THE workspace button SHALL show its icon and not its name, whatever the tab bar position, and WHEN restored to `true` the name SHALL return | live: `the workspace button shows only its icon` |
| AC-29 | WHILE `show_name` is `false`, THE `body` SHALL carry `data-vivarcdi-workspace-name="hidden"`, and SHALL carry none otherwise or after the module stops | auto: `marks the body while the workspace name is off` |
| AC-30 | WHEN the preference changes, THE marker SHALL change with it, with no reload | auto: `follows show_name when it changes` |
| AC-31 | THE stylesheet SHALL hide the workspace button label only under that marker, and SHALL NOT hide the icon | auto: `hides the workspace label only under its marker` |
| AC-32 | THE page SHALL draw every on/off choice as a switch with `role="switch"` and `aria-checked`, the label and an italic faded explanation at the left and the toggle at the right, and SHALL draw no checkbox | auto: `draws an on/off choice as a switch` |
| AC-33 | WHEN the user activates a switch, THE page SHALL flip it and report the new value once; WHILE a switch is disabled, IT SHALL keep its state, ignore the activation and show its reason | auto: `a disabled switch keeps its state and shows its reason` |
| AC-34 | THE page SHALL draw the rows of a group in one card with a hairline between two rows and none after the last | auto: `draws the rows of a group in one card with separators` |
| AC-35 | Superseded by [124](../124-settings-gallery/spec.md#what-changes-in-075): THE Features section SHALL draw an icon square for each module, colored by the group of the module, and a neutral one for a module without a group | auto: `keeps the features of a group in one card` |
| AC-36 | THE Icon section SHALL show one radio card per application icon, with its name, and a check mark on the chosen card only | auto: `lists the application icons as radio cards` |
| AC-37 | WHEN the user chooses an icon card, THE section SHALL show the command that applies it with a Copy button, and SHALL write no choice, call no preference and run nothing | auto: `shows the command for the chosen application icon and applies nothing` |
| AC-38 | Superseded by [124](../124-settings-gallery/spec.md) AC-15: THE stylesheet SHALL draw the switch (off and on), the group card, the separator and the feature icon square from Vivaldi's variables, and SHALL NOT style `input[type=checkbox]` | live: `the settings page is readable on every theme` |
| AC-39 | Superseded by [124](../124-settings-gallery/spec.md) AC-1 and AC-4: WHILE the page is longer than the window, THE navigation SHALL stay in view and only the content SHALL scroll, so that a click on a navigation link shows its section | auto: `keeps the tabs in view while the panel scrolls` |

AC-28 runs in the lab, whose fixture has the tab bar on the left (`vivaldi.tabs.bar.position` is
`left` in `tests/live/profile/Preferences.json`): the name is hidden there only by our CSS, so the
scenario proves the rule where Vivaldi alone does not. The shortcut scenarios (AC-1, AC-9) and AC-21
depend on harness work listed in [tasks](tasks.md) (T15, T16).

AC-18 is the manual step for the look: whether a page "looks like Vivaldi's" cannot be asserted by a
test; the variables and structure are covered by AC-5 to AC-7. AC-21 is the second manual step and
answers a different behavior, the reach of the page: the lab copy cannot hold a new file under
`vivarcdi/` (see Q-1), so it is proven on Tore's install until the harness change below lands.

## Amendment Q-13: the shortcut works while a web page has the focus

Amendment of 2026-12-05, **approved by Tore, 2026-12-05**.

### The problem

- Measured by Tore on 2026-12-05, on their install: the shortcut opens the page only while the
  address field has the focus.
- Read from the code: `SettingsPage` listens for `keydown` on `window.html` only, and a web page in a
  webview keeps its keys. `ArchiveKeys` solves the same case with a page script that forwards them.
- The watch fails the scenarios that press the shortcut without focusing the interface
  ([run](https://github.com/valsar6/VivArcDi/actions/runs/47531638175)). That this is their cause is
  inferred.

### Requirement

- **FR-23.** WHILE the focus is in a web page that accepts page scripts, WHEN the user presses the
  `shortcut` combination, THE module SHALL open the page "VivArcDi Settings" once, and the web page
  SHALL NOT receive that key press as its own.
- **FR-24.** THE module SHALL open the page only on a message that carries the token of this window.
- **FR-25.** IF page scripts are not available, THEN THE shortcut SHALL keep working while the
  interface has the focus and one warning SHALL be logged.
- **FR-26.** WHEN the module stops, THE page script SHALL be removed from the pages that hold it.
- **FR-27.** WHERE the `shortcut` combination has neither `Mod` nor `Alt`, THE module SHALL NOT forward
  it from web pages; it SHALL keep working while the interface has the focus.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-40 | WHEN a page forwards the shortcut with the token of the window, THE module SHALL open the page once | auto: `opens the settings page on a shortcut forwarded by a page` |
| AC-41 | IF a message carries another token, THEN THE module SHALL open nothing | auto: `ignores a settings shortcut with a foreign token` |
| AC-42 | WHEN the configured combination is pressed in a page, THE page script SHALL cancel it and forward it, and SHALL leave every other key alone | auto: `forwards only the configured settings shortcut` |
| AC-43 | IF page scripts are not available, THEN THE shortcut SHALL still work from the interface and one warning SHALL be logged | auto: `keeps the settings shortcut when page scripts are missing` |
| AC-44 | WHEN the module stops, THE page script SHALL be removed | auto: `removes the settings page script on stop` |
| AC-45 | WHEN the shortcut is pressed while a web page has the focus, THE window SHALL open the page | live: `opens the settings page from a focused web page` |
| AC-46 | WHEN Tore presses the shortcut inside a website on macOS and Debian, THE page SHALL open | manual |
| AC-47 | WHERE the combination has neither `Mod` nor `Alt`, THE module SHALL put no page script in the pages | auto: `does not forward a shortcut without Mod or Alt` |

The scenarios of AC-1 and AC-9 SHALL give the focus to the interface before they press the shortcut:
on the Start Page no page script can run.

### Limits

The Start Page and the other pages that refuse page scripts keep today's behavior. So does a focus
inside an embedded frame, a web panel or another webview that is not a tab.

### Alternatives

- A shortcut event of Vivaldi itself: it might cover every page, and needs a spike.
- Only focus the interface in the scenarios: the watch passes and the defect stays.

### Open questions of this amendment

- [x] **Q-13.** Approve the amendment? Recommendation: yes, with the limit on pages that refuse
  scripts.
  **Answered (Tore, 2026-12-05):** yes.

## Out of scope

- Applying the application icon: the installer command, replacing the icon of the app on macOS and
  Debian, restoring the default. It is **spec 079** (Draft, a separate pull request, not in this
  branch); 075 only displays the icons and the command text (FR-20, FR-21).
- The content of the Themes, Features and Troubleshooting sections beyond FR-5 to FR-7 and FR-17 to
  FR-19: previews, the exact list of groups and colors beyond the first table, the format of the report. Each gets its own spec or a revision of this one.
- New themes, and any change to `theme apply` or the installer's theme flow.
- The wave layouts themselves and their stylesheet ([074](../074-toolbar-waves/spec.md)).
- Any other window preference on the page; the allow-list grows only by a revision of this spec.
- Changing the tab bar position, or showing the name differently from Vivaldi's own rule when
  `show_name` is `true` (while the tab bar is left or right, Vivaldi shows the name; we only hide it).
- A switch for any option other than `enabled` and `show_name`; the switch widget is ready for them.
- Changing an option of a module other than `enabled` (a later spec, per module).
- Syncing the choices between devices, import and export of settings.
- Translations of the page (English only, like the rest of the interface).

## Open questions

- [x] **Q-1. How the page is reached.** Evidence in [Spike results](#summary).
  - **A. A section inside Vivaldi's own settings tab (`chrome://settings/`).** The page lives where
    users expect it. Fragile: no `vivaldi.prefs` there, `chrome.scripting.executeScript` refused,
    `webview.executeScript` worked only for the `chrome://settings/` form and never for
    `vivaldi://settings`, cause unknown.
  - **B. A VivArcDi page under the resources `vivarcdi/` folder, opened as a tab** with
    `chrome.tabs.create({url: 'chrome-extension://<id>/vivarcdi/<page>.html'})`. Vivaldi's own shipped
    pages open this way and have `chrome.storage` and `vivaldi.prefs`. The page is ours and stable.
  - *Recommendation:* B, with two proofs before Approved. **Proof 1**, the file is built and
    installed: today the build copies only `.json` and the installer copies all of `dist/`, so the
    build needs to also copy the page; proven by AC-19. **Proof 2**, the page opens with
    `vivaldi.prefs`: proven on Tore's install by AC-21 (manual), because the lab cannot hold the file.
    Dependency, not written here: a change to [046](../046-live-verification/spec.md) that serves
    `vivarcdi/*.html` in the lab through CDP `Fetch` interception, so Proof 2 can later become a
    `live:` check. A stays as the fallback only if B fails Proof 2.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: option B, an own page under `vivarcdi/`, with its two proofs (AC-19 auto, AC-21 manual on Tore's install).

- [x] **Q-2. Where it opens from.** A button in the sidebar, a menu entry, a command (Quick Commands),
  or a link in the boot notice.
  *Recommendation:* a command plus a link in the boot notice of 039 for a broken start, and a
  button in the panel bar once the page exists; no tab bar button, which is crowded.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: a command plus a link in the boot notice, and a panel bar button later.

- [x] **Q-3. Where choices are stored.** `config.json` is deployed by the installer and fetched
  read-only, so the payload cannot write it and a reinstall can overwrite it. `vivaldi.prefs` can set
  Vivaldi's own preferences but is not known to accept new keys. `chrome.storage.local` (037, 041)
  is writable, versioned and reports outcomes.
  *Recommendation:* VivArcDi's own choices (layout, module switches) in `chrome.storage.local` under
  one versioned key, read at boot over the `config.json` defaults; the theme stays in Vivaldi's
  preferences, written the way the installer does (read [029](../029-arc-light-theme/spec.md),
  [051](../051-more-themes/spec.md)) if `vivaldi.prefs.set` allows it, else the card shows the
  current theme and the command to change it.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: `chrome.storage.local` under one versioned key; the theme in Vivaldi's preferences.

- [x] **Q-4. How sections register.** A static list in the page, or a registry the modules add to.
  *Recommendation:* a `SettingsSection` interface and a registry like `ModuleRegistry`
  (`src/modules/index.ts`), with an optional static `settingsSection` on a `Module`; the four
  sections of this spec are the first entries.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: a `SettingsSection` interface and a registry.

- [x] **Q-5. How Vivaldi's look is reproduced.** Reuse Vivaldi's own settings CSS (only possible in
  option A, and tied to its class names), or own SCSS that reads Vivaldi's CSS variables.
  *Recommendation:* own SCSS in `src/styles/`, using Vivaldi's color variables and the dimensions
  measured from "Layout presets" and "Page appearance"; no copy of Vivaldi's stylesheet.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: own SCSS over Vivaldi's CSS variables.

- [x] **Q-6. Who owns the wave card previews.** 075 draws cards; 074 knows what a wave looks like.
  *Recommendation:* 074 supplies one preview per layout in its wave data (`Wave.preview`, `{before, after}`:
  rows above and below the tab strip, of rows, groups and spacers; requirement of 075 on 074, see the design) and owns the data; the previews follow the measured structure (full-width rows
  for Workspace and NewTab, a horizontal group for small buttons, flexible spacers; AC-20). 075 only
  places them in cards, in the order of the Summary, so a layout and its preview change together.
  Answered (Tore, 2026-11-28): approved with the spec on 2026-11-28, with the recommendation: 074 owns the previews and the data, 075 places them.
- [x] **Q-7. The shortcut that opens the page.** Default `Mod+Alt+,`, a `settings-page` option of
  `src/config.json` that the user can change. Free in VivArcDi (it uses Cmd+Opt+[ and ], Cmd+Opt+N,
  Cmd+Shift+K, Cmd+T, spec 014); **to confirm in Vivaldi**, whose own shortcut table is inside the
  browser and cannot be read from its resources or `vivaldi.prefs`. Tore accepts it only if free: the
  manual checklist has a step to search the combination in Vivaldi Settings > Keyboard and, if it is
  taken, to choose another and update the default.
  Answered (Tore, 2026-12-06, in chat): `Cmd+Alt+,` is free in Vivaldi; the default stays.
- [x] **Q-8. Where the icon-only option is stored.** Answered (Tore, 2026-11-28, in chat; scope
  change): in Vivaldi's own preference `vivaldi.workspaces.button.show_name`, not in VivArcDi's
  storage, so Vivaldi's own settings and the page always agree; nothing of ours to migrate or back up.
  AC-28 is the only live check of it and does not need the page file, so it can run in the lab today.
- [x] **Q-9. The option on a left or right tab bar.** Evidence: spike of 2026-11-28 (Vivaldi 8.3): the
  button in a tab bar toolbar always shows its name while the tab bar is left or right; the native menu
  entry is disabled there; with the tab bar top or bottom, `false` hides the name within 0.5 s and `true`
  brings it back within 3 s. Options: disable the box with a reason (spike, point 2), or enforce the
  option with our own CSS. Answered (Tore, 2026-11-28, in chat): VivArcDi's own CSS, so the option also
  works with the tab bar on the left or right; the box stays enabled everywhere (FR-15, FR-16, AC-29 to
  AC-31).
- [x] **Q-10. The command the Icon section shows.** The command and the list of icons belong to 079,
  which is Draft. *Recommendation:* 075 ships the section with a placeholder
  `vivarcdi icon apply <id>` and a two-entry list (default and one more) in one data file, so 079 only
  replaces that file; if 079 chooses another command, one constant changes.
- [x] **Q-11. The groups and colors of the features.** *Recommendation:* the groups of the design
  table (sidebar, address bar, tabs, workspaces, pages, system), one palette entry each, one neutral
  entry; Tore adjusts colors by eye in T21, like the stylesheet in T6.
- [x] **Q-12. DOM marks: classes or `data-vivarcdi-*` attributes.** Answered by Tore on 2026-11-29: attributes,
  as the code-style rule asks; see the design.

## References

- Mockup: <https://claude.ai/artifact/1GZq7xVP3D6H8MKnRmXyuG>, section "Pagina Impostazioni VivArcDi".
- [074 Toolbar waves](../074-toolbar-waves/spec.md): the tab bar section; its design fixes the service, the marker `data-vivarcdi-wave` and the wave data.
- [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md): a separate Draft, related only.
- Spec 079 (application icon): a separate Draft with its own pull request; no link until it is on `main`.
- Arc's settings (switch rows, grouped cards, the Icon pane): the model of the amendment of 2026-11-29.
- [036 Module options](../036-module-options/spec.md), [037 Versioned storage](../037-versioned-storage/spec.md),
  [038 Page scripts](../038-page-scripts/spec.md), [039 Boot self-check](../039-boot-self-check/spec.md),
  [041 Write outcome](../041-write-outcome/spec.md), [046 Live verification](../046-live-verification/spec.md).
- [028](../028-arc-sidebar-look/spec.md), [029](../029-arc-light-theme/spec.md),
  [051](../051-more-themes/spec.md): the themes.
- `src/core/boot/VivArcDi.ts`, `src/loader.ts`, `src/core/browser/BrowserPrefs.ts`,
  `installer/vivarcdi/window_patch.py`, `installer/vivarcdi/theme.py`.
