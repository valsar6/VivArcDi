# 124 Settings gallery: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/settings-gallery` from the newest `origin/main`, after the design is approved. It is a
feature branch: minor bump. The checks are written red first. The tasks run in order; T1 and T2 do not
depend on T3 to T6.

- [x] **T1.** The [color channel](design.md#the-color-channel), window side: `WindowColorsProtocol`,
  `WindowColorsBridge`, the bound channels and the count of open pages in `BridgeListener`, the wiring in
  `SettingsPage`. Tests also cover a page of another window, which gets no answer and no push. Satisfies
  AC-17 and AC-18 (NFR-1, NFR-5). Done when `watches the colors only while the settings page is open`,
  `the color channel only reads` and all of `tests/modules/settingspage` pass.
- [x] **T2.** The [colors of the page](design.md#the-colors-of-the-page): `CssColor`, `PageColors`,
  `WindowColorsClient`, `PageLook`, and their start in `PageStarter`. A test applies the rules to the 32
  sets of the probe and to the two neutral sets and asks for 4.5 and 3. Satisfies AC-10 and AC-11 (FR-6,
  FR-7, FR-8, NFR-3). Done when `uses the neutral colors when the window does not answer` and `shows no
  other colors while it waits for the window` pass.
- [x] **T3.** The [tabs](design.md#tabs): `tab` in `SettingsSection` and in each section, `SettingsTabs`,
  the panels in `SettingsApp`, the new titles, `settings.html`. Satisfies AC-1 to AC-4 (FR-1 to FR-3).
  Done when their four checks pass, and a section that fails still leaves the others.
- [x] **T4.** The [drawing of a window](design.md#the-drawing-of-a-window) in the three kinds of card, the
  ring and the SVG check mark. Satisfies AC-5 and AC-6 (FR-4, FR-5). Done when `draws a window in every
  look card`, `draws each tab bar layout from its wave` and the tests of the three sections pass.
- [x] **T5.** The [feature names](design.md#feature-names) and the icon without a color of its own.
  Satisfies AC-14 (FR-10, FR-11). Done when `names the features by what they do` passes and every module of
  `src/config.json` has a name in the table.
- [x] **T6.** The [search](design.md#search). Satisfies AC-12 and AC-13 (FR-9). Done when `finds an option
  in any settings tab` and `says when no setting matches` pass, also after a section draws itself again.
- [x] **T7.** The stylesheet: `settings-page.scss` with the [layout](design.md#layout), the states for
  focus, pointer and disabled, and the motion. The only colors written in it are those of the theme
  drawings. Satisfies AC-19 (FR-12, NFR-2, NFR-4). Done when `the settings page keeps still with reduced
  motion` and all of `tests/styles` pass, and the page built from the branch matches the chosen sketch at
  1400 px.
- [x] **T8.** The live scenarios: the five of the spec, and the existing ones that click outside Look. The
  one on the change of theme also opens a second window on a workspace of another color and checks that the page
  keeps the colors of its own. The one on contrast measures text, icons, rings and switches on the five
  themes and with the Vivaldi skin. Satisfies AC-7, AC-8, AC-9, AC-15 and AC-16 (NFR-6). Done when they
  pass in the GitHub lab on Debian or Ubuntu and on Windows, with the other scenarios of the settings page.
  macOS has no runner: the pull request says so.
  Runs of 2026-12-30: Ubuntu (Vivaldi 8.3.4191.69) 52761055879, 52762076585 and 52762854076; Windows
  (8.3.4191.57) 52762082396 and 52762861685. The first run failed AC-16 at 480 px, in Look and in the import:
  fixed in the stylesheet, and the scenario passes on both since then.
- [x] **T9.** Docs and version: `docs/manual/settings.md`, `docs/manual/tab-bar.md`,
  `docs/manual/README.md`, `docs/architecture.md`, `README.md`; the replaced criteria in
  [075](../075-settings-page/spec.md); the row of `docs/not-yet.md`; statuses to `Implemented`;
  `CHANGELOG.md`; the minor bump in `package.json` and `installer/vivarcdi/__init__.py`. Done when the
  structure tests pass and the checks of the pull request are green.
