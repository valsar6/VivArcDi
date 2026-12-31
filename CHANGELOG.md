# Changelog

All notable changes to VivArcDi are recorded here. The format is
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and VivArcDi follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions before 0.88.0 are not listed here; their notes are in the
[GitHub releases](https://github.com/valsar6/VivArcDi/releases).

<a id="0.127.0"></a>
## [0.127.0] - 2026-12-31

### Added
- On Linux, **Cookies and site data** in the site controls panel opens VivArcDi's own dialog: the cookies and storages of the site, **Clear site data** to remove them and reload the page, and **All site data** to open Vivaldi's on-device site data page. Back, Escape or a second click closes the dialog and leaves the panel open (spec 096, issue #747).

<a id="0.126.3"></a>
## [0.126.3] - 2026-12-31

### Fixed
- Escape always closes the "Edit Theme Color" panel. Before, on the start page, Vivaldi could give the keyboard to the search field just before the key arrived, and the panel stayed open (spec 019).

<a id="0.126.2"></a>
## [0.126.2] - 2026-12-30

### Fixed
- A tab dragged sideways out of the tab list and released on the Favorites or on the folders stays in its window. Before, Vivaldi moved it to a new window, where it lost its link and showed as an extra tab (spec 087, issue #380).

<a id="0.126.1"></a>
## [0.126.1] - 2026-12-30

### Fixed
- The live scenarios that seed a workspace remove it for good: Vivaldi is restarted on the same profile after the workspace is unlisted, so its own store no longer brings it back into a later scenario's list (issue #731, issue #732).
- The live scenario of a popup window that closes and leaves the browser as it was runs its placement checks in a fresh tab when the active tab is Vivaldi's New Tab, which resets to its start page when the tab bar moves back to the left (issue #731, issue #732).

<a id="0.126.0"></a>
## [0.126.0] - 2026-12-30

### Added
- The site controls panel starts with the site: a lighthouse, the hostname and the state of the connection, so a page that is not secure is told apart at once (spec 096).
- A Reset button gives the site its default settings back, and a change that needs it offers Reload (spec 096).

### Changed
- The site controls panel is wider and rounder, with still water at its bottom (spec 096).
- Permissions are switches, and the level of the ad and tracker blocking is chosen in one click (spec 096).
- Pinned extensions come first and turned off ones are folded away. The menu of an extension opens next to it, and Manage takes the place of the + button (spec 096).
- Cookies and site data is at the bottom of the panel (spec 096).

### Fixed
- An action that fails, or a control that is off, says why in the panel (spec 096).

<a id="0.125.0"></a>
## [0.125.0] - 2026-12-30

### Added
- A search icon at the start of the open address (spec 082).

### Changed
- The open address is wider, taller and rounder, with a wave of the accent color at its bottom and larger suggestions. With the bar at the bottom of the window, it grows upward (spec 082).
- The site information icon is a small lighthouse in the shape of an "i" (spec 119).

### Fixed
- A click on the address selects all of it, ready to be replaced or copied (spec 082).
- Vivaldi's list of suggestions closes with the address, instead of staying open behind it (spec 082).
- Text typed in the address and not submitted goes away when the address closes, and the site information icon no longer searches for it (spec 082).
- With the bar on the right and a narrow sidebar, the open address stays inside the window (spec 082).
- The warning of a page that is not secure stays visible while the address is open (spec 082).

<a id="0.124.0"></a>
## [0.124.0] - 2026-12-30

### Changed
- The styles take the text, background and highlight colors of the theme from one place, and share one focus ring and one panel surface. Nothing looks different under a theme that sets these colors, as Vivaldi's do (spec 123).

<a id="0.123.0"></a>
## [0.123.0] - 2026-12-30

### Added
- **Find a setting** in the settings page searches the options of every tab (spec 124).

### Changed
- The settings page has a new layout: four tabs (Look, Features, Import from Arc, Help), and a small window drawn in each card of the themes, the tab bar layouts and the website appearance (spec 124).
- The features have names that say what they do, such as **Drag to split view** in place of **Drag split** (spec 124).

### Fixed
- The settings page wears the colors of its window and follows them. Before, it stayed light under every theme (spec 124).

<a id="0.122.1"></a>
## [0.122.1] - 2026-12-30

### Fixed
- The address edit popup sits on the pill again when another row of buttons shares the navigation row's class: the panel clears only the Back, Forward and Reload row (spec 119, spec 082).

<a id="0.122.0"></a>
## [0.122.0] - 2026-12-29

### Added
- Import from Arc brings the color of each space, with its intensity and grain, to the workspace with its name. A workspace that already has a color keeps it, and the workspace sync must be on (spec 118).

### Fixed
- Import from Arc creates the missing workspaces by itself. Before, the settings page kept the focus, so the workspace sync waited and the import ended with "Not created yet" (spec 118).

<a id="0.121.1"></a>
## [0.121.1] - 2026-12-29

### Fixed
- In the sidebar look, the subtitle of a Live Folder row uses the sidebar muted color instead of 65% opacity, so secondary text stays readable on every light palette (spec 120).

<a id="0.121.0"></a>
## [0.121.0] - 2026-12-29

### Added
- A **Translate** button in the address bar of the sidebar opens Vivaldi's translate dialog for a page in another language, and reads **Show original** while the page is translated (spec 119).

### Changed
- The icons at the right of the address field are clear and evenly spaced: the site information button is an "i" in a circle, the bookmark button leaves the sidebar's address bar, and while the address is open **Copy link** stays visible and copies the page's address without closing the field (spec 119).
- The open address has a thin border and no longer overlaps the back, forward and reload row (spec 119).

<a id="0.120.0"></a>
## [0.120.0] - 2026-12-28

### Changed
- Text sizes and shadows come from named scales in the styles, so the same kind of floating surface casts the same shadow everywhere; the dialog and toast text grow from 12.5px to 13px and the Live label from 9px to 10px (spec 122).

<a id="0.119.2"></a>
## [0.119.2] - 2026-12-28

### Fixed
- The selected row of the command bar of Little Arc is readable: a darker indigo with a white title and a clearer host, the same in light and dark mode (spec 005).

<a id="0.119.1"></a>
## [0.119.1] - 2026-12-28

### Fixed
- In the folder preview panel, "never opened" shows only on the rows without a record when another shown row has a time. A folder whose tabs were never opened no longer repeats it on every line, and neither does a search that leaves only unrecorded rows (spec 008).

<a id="0.119.0"></a>
## [0.119.0] - 2026-12-28

### Added
- The sidebar can take the colors of the active Vivaldi theme: turn on **Colors from the Vivaldi theme** at the top of the Themes section of VivArcDi Settings, and the tab bar and the sidebar follow a change of theme (spec 120).

### Changed
- The grey text of the sidebar is readable on every palette, and the active row of a folder shows the same pill and shadow as an active Today row (spec 120).

<a id="0.118.0"></a>
## [0.118.0] - 2026-12-28

### Added
- Import from Arc, in VivArcDi Settings: choose the sidebar file of Arc and get its Favorites, spaces, folders and pinned links in Vivaldi. It shows what is in the file first, only adds, and can be undone (spec 118).

<a id="0.117.0"></a>
## [0.117.0] - 2026-12-28

### Added
- Give each workspace its own color, like an Arc space: right click the space header, choose **Edit Theme Color…** and drag the handle, or pick a swatch. The tab bar, the frame around the page and the bottom bar take the color, with up to three colors, a strength and a grain, and it changes when you switch workspace. Turn it off with **Space theme color** in the settings page (spec 019).

<a id="0.116.1"></a>
## [0.116.1] - 2026-12-28

### Changed
- In the site controls panel a click on an extension runs it at once. A right click opens its menu, with pin, turn off and options; so does a click on an extension that is turned off (spec 096).
- The site controls panel has a calmer look: one strip for the page actions, six extensions per row with the add button beside the title, one line per site setting, an icon on every menu item and no outlines (spec 096).

### Fixed
- The site controls panel and the pinned buttons of the address field show the icon of every extension that has one. Before, an extension with only a big icon, or with an icon only on its button, showed a puzzle piece. An extension with no icon at all shows a small island (spec 096).

<a id="0.116.0"></a>
## [0.116.0] - 2026-12-28

### Added
- Small line drawings from a nautical chart in three quiet places, in the color of the text around them: a buoy in the empty archive, a spyglass when a folder search finds nothing and a lighthouse beside the name of VivArcDi Settings. The tab list does not change (spec 121).

<a id="0.115.1"></a>
## [0.115.1] - 2026-12-28

### Fixed
- A Favorite opened with a click is a pinned tab again on Vivaldi 8.3, so Cmd+W or Ctrl+W no longer closes its page (spec 003).
- A pinned tab that arrives from another computer is pinned here too on Vivaldi 8.3. Before, it opened as a normal tab and was then removed from the synced list (spec 030).

<a id="0.115.0"></a>
## [0.115.0] - 2026-12-28

### Added
- Drag a link of your folders or a Favorites tile onto an edge of the page to see both pages at once: side by side on the left and right edges, one above the other on the top and bottom ones. An area shows where the page will go, and the link or tile stays where it is. Turn it off with **Drag split** in the settings page (spec 022).

<a id="0.114.7"></a>
## [0.114.7] - 2026-12-27

### Fixed
- The five VivArcDi themes color the whole window on Vivaldi 8.3: the frame around the page, the address bar and the status bar follow the theme, and the address bar is no longer black or white. Run `theme apply` again to update the themes already in Vivaldi (specs 029 and 051).
- Choosing a VivArcDi theme turns off Vivaldi's theme schedule, which is on in a new profile and ignored the choice; `theme restore` puts it back (spec 029).
- The top and the bottom of the sidebar continue the gradient of the theme instead of showing a band of one color (spec 029).

<a id="0.114.6"></a>
## [0.114.6] - 2026-12-27

### Fixed
- Choosing Still water now says when it would lose the changes you made to the toolbar buttons after a wave, also when you only added a button, and no longer promises a copy that is not kept. It does not ask when nothing would be lost (spec 074).

<a id="0.114.5"></a>
## [0.114.5] - 2026-12-27

### Fixed
- Still water no longer replaces your own toolbar buttons: not when it is the first wave you choose, nor when you choose it again after an edit. Choosing the current wave no longer asks for a confirmation (spec 074).

<a id="0.114.4"></a>
## [0.114.4] - 2026-12-27

### Fixed
- The button that confirms a toolbar wave is no longer below the edge of the window when the popover opens beside the VivArcDi Settings button (spec 085).

<a id="0.114.3"></a>
## [0.114.3] - 2026-12-26

### Fixed
- The line that shows where a dragged tab will land no longer vanishes when a page finishes loading while the pointer is still (spec 012, #684).

<a id="0.114.2"></a>
## [0.114.2] - 2026-12-26

### Fixed
- The site info popup no longer stays behind, invisible, when Vivaldi has already started to close it: VivArcDi pressed its button once more (spec 080, #684).

<a id="0.114.1"></a>
## [0.114.1] - 2026-12-24

### Fixed
- Closing the last tab of a workspace no longer leaves the sidebar outside it: the header, the pinned tiles, the Favorites, the unread dot, saved links and Clear follow the workspace Vivaldi shows (spec 117, #677).
- Workspace sync no longer creates or renames a workspace to a name another workspace here already has.

<a id="0.114.0"></a>
## [0.114.0] - 2026-12-23

### Added
- Maintainer tooling: `npm run watch -- verify` reruns the failing checks of a triaged snapshot watch issue on GitHub Actions, on the same commit and Vivaldi version, and closes the issue when every run passes. The `live-lab` workflow takes an optional `version` input (spec 113). Nothing changes in Vivaldi.

<a id="0.113.0"></a>
## [0.113.0] - 2026-12-23

### Added
- Maintainer tooling: `npm run watch -- triage` has one read-only Claude pass read each open snapshot watch issue with new failing checks and posts its classification as one comment (spec 111, `docs/watch-triage.md`). Nothing changes in Vivaldi.

<a id="0.112.0"></a>
## [0.112.0] - 2026-12-23

### Added
- Unread dot: a Favorite tile or a pinned tile whose tab title carries an unread count, such as `(3) Home / X`, shows a small dot at its bottom right in the theme's accent colour. Off by default; turn it on in the Features section of the settings page (spec 116).

<a id="0.111.2"></a>
## [0.111.2] - 2026-12-19

### Fixed
- A pinned tab drawn as a tile can be unpinned or closed with the mouse: a right click on the tile opens the menu of a pinned row (Edit Pinned Page, Close tab, Unpin tab) instead of Vivaldi's tab bar menu (spec 059).

<a id="0.111.1"></a>
## [0.111.1] - 2026-12-19

### Fixed
- Extension icons in the site controls panel and in the pinned buttons of the address field: the icon is asked with the match type that accepts a bigger size, so an extension without an icon of exactly 16 or 32 px shows its closest icon and not the puzzle (#651).

<a id="0.111.0"></a>
## [0.111.0] - 2026-12-17

### Added
- Wave 1 of spec 110: acceptance criteria of specs 000, 001, 002, 009, 012, 015, 028 and 032 that were checked by hand now name `auto:` tests or `live:` scenarios (new tests, style tests and lab scenarios). Parts that cannot be automated stay `manual` as the annex of spec 110 states. No change to the payload or the installer.

<a id="0.110.0"></a>
## [0.110.0] - 2026-12-17

### Added
- Structure tests for spec 110: readers for the conversion annex, the check column of a spec and the names of the tests, with unit tests on synthetic text. No change to the payload or the installer.

<a id="0.109.18"></a>
## [0.109.18] - 2026-12-17

### Changed
- The live check `library opens a panel with the panel bar hidden` waits for the panel to settle with the shared `waitForStable` helper instead of its own loop; the wait and the 400 ms quiet period are the same, and a failure reports the last frame readings.

<a id="0.109.17"></a>
## [0.109.17] - 2026-12-17

### Changed
- The live check `library opens a panel with the panel bar hidden` waits until the panel, its list and the bar button have kept the same state for 400 ms before it chooses the panel again to close it: in full Windows runs the close press was sometimes lost while the list was still laying out (issue #629).

<a id="0.109.16"></a>
## [0.109.16] - 2026-12-16

### Fixed
- A closing of the site info or extension popup that the window asks while Vivaldi's opening animation still plays (page focus, click outside, Escape, close button) is held and sent once, when the animation ends or after 750 ms, and not at all if the popup has left by then: until now the press was ignored during the animation and the popup stayed open.

<a id="0.109.15"></a>
## [0.109.15] - 2026-12-16

### Fixed
- The site info popup opens when Vivaldi loses the first native press after the address panel closes to hand over to it: the site popup window presses the native button once more when no popup appeared within 300 ms (issue #621, spec 082, AC-29).

### Changed
- The live check `address edit popup info icon takes the press` records a timeline of the page (blur, untrusted presses with their callers, popup classes) and reports it when the site info popup does not appear.
- A unit test and a live check cover the page taking the focus once the site info popup is open.

<a id="0.109.14"></a>
## [0.109.14] - 2026-12-16

### Fixed
- A popup window no longer closes when the page takes the focus before Vivaldi's native popup has appeared, so the closing no longer presses the native button a second time and shuts the popup that is still opening (issue #622, in part: the info icon check still fails in the full run of the lab).

<a id="0.109.13"></a>
## [0.109.13] - 2026-12-15

### Fixed
- Escape on the site info popup opened from the address field button presses the native button once: the popup window closes it, so the popup no longer closes and reopens when the window blur and the key arrive together (spec 080, AC-43 to AC-45).

<a id="0.109.12"></a>
## [0.109.12] - 2026-12-15

### Fixed
- The native popup close scenario records a timeline of the page from the Escape to the timeout and reports it in the failure message, or as a report note when the popup closes: the identity of the popup node, its removal, addition and exit classes, the Escape keydown at the window in capture, at the document in capture and at the window in bubble with its defaultPrevented, the window blur, and the untrusted pointer and click events with the call frames of each press, so the report tells never closed, click missing and closed then reopened apart (spec 080).

<a id="0.109.11"></a>
## [0.109.11] - 2026-12-15

### Fixed
- The lab summary finds the `outcome.json` files of downloaded artifacts in nested folders (issue #598).

<a id="0.109.10"></a>
## [0.109.10] - 2026-12-15

### Fixed
- Vivaldi snapshot 8.4.4254.33 keeps the address panel stable and hides the compact workspace label (issue #609).

<a id="0.109.9"></a>
## [0.109.9] - 2026-12-15

### Fixed
- Vivaldi snapshot 8.4.4254.33 keeps the address panel stable and hides the compact workspace label (issue #609).
- The native popup close scenario reports the focused element right after the focus call and 100 ms after Escape when the popup is still in the document, so the report tells whether the focus reached the popup (spec 080).

<a id="0.109.8"></a>
## [0.109.8] - 2026-12-15

### Fixed
- Vivaldi 8.3 uses the current extension-popup markup while older 8.3 builds still use the legacy markup (issue #608).

<a id="0.109.7"></a>
## [0.109.7] - 2026-12-14

### Fixed
- The live lab waits for the active line of the payload before running the first check, so the root check no longer starts before the modules have mounted their parts (spec 108).

<a id="0.109.6"></a>
## [0.109.6] - 2026-12-14

### Fixed
- The native popup close scenario reports the state of the DOM and the window size when the popup is still in the document after Escape or a click outside (spec 080).

<a id="0.109.5"></a>
## [0.109.5] - 2026-12-14

### Fixed
- The wait for the copy-link and site-controls buttons reports the state of the DOM and the window size when the buttons do not appear in the address field of the tab bar (spec 108).

<a id="0.109.4"></a>
## [0.109.4] - 2026-12-14

### Fixed
- The live lab measures the frame of the browser window and asks for that much more, so the page area gets the pinned size on Windows too (spec 108).

<a id="0.109.3"></a>
## [0.109.3] - 2026-12-14

### Fixed
- The address edit info icon scenario waits for the address field to be ready and reports the state of the DOM when the site info popup does not open (spec 082).

<a id="0.109.2"></a>
## [0.109.2] - 2026-12-14

### Fixed
- The Windows lab fails instead of continuing when the window cannot take the pinned size, sets a display large enough for it, and turns Vivaldi's native occlusion calculation off so the interface keeps animating and answering; a failed driver call saves its screenshot before the scenario cleans up (spec 108).

<a id="0.109.1"></a>
## [0.109.1] - 2026-12-14

### Fixed
- The on-demand lab runs on `workflow_dispatch` again: the "Run the lab" step is unconditional, so a dispatched run (and the T10e gate) runs the lab instead of skipping it (spec 106).

<a id="0.109.0"></a>
## [0.109.0] - 2026-12-14

### Added
- Windows support, step 10: the Windows lab job and the full catalog. The job runs every live scenario on a Windows Vivaldi, and the installer import check of AC-8 runs on a Windows test job, so Windows is covered by the lab like Linux and macOS (spec 108, T10e).

<a id="0.108.1"></a>
## [0.108.1] - 2026-12-14

### Fixed
- The live scenarios load their pages from the `blank.html` and `blank-2.html` fixtures instead of `file:///` and `/etc` paths, so the address checks also pass on Windows, where those addresses do not resolve (spec 108).

<a id="0.108.0"></a>
## [0.108.0] - 2026-12-14

### Added
- The live lab harness starts and stops on Windows: Node with npm's bundled CLI instead of the `npm.cmd` shim, `taskkill /T /F` instead of a POSIX process-group kill, and no signal re-raise (spec 108, T10c).

<a id="0.107.0"></a>
## [0.107.0] - 2026-12-14

### Added
- The live lab prepares and runs a lab copy of Vivaldi on Windows: a Windows layout rooted at `%LOCALAPPDATA%`, `shutil.copytree` on Windows, a platform rooted at a folder on `WindowsPlatform`, and a package fetch that uses the Vivaldi installed by the job instead of `dpkg-deb` (spec 108, T10b).

<a id="0.106.0"></a>
## [0.106.0] - 2026-12-14

### Added
- The reusable live lab job runs on a Windows runner: a `runner` input (default `ubuntu-latest`), Vivaldi 8.3.4191.57 installed with Chocolatey, no Xvfb, and the lab workflow can dispatch it with one scenario as the smoke of spec 108 T10a.

<a id="0.105.1"></a>
## [0.105.1] - 2026-12-14

### Fixed
- The live check of the native address popups closes them with a real click on a clear point of the
  chrome instead of one over the page, finds the site-info popup with its own selector under `#browser`
  and gives the address field a second focus when the panel does not open, so the Escape and
  outside-click scenario passes on Vivaldi 8.3 and 8.4 (spec 080, issues #574 and #581).

<a id="0.105.0"></a>
## [0.105.0] - 2026-12-14

### Added
- Windows support, step 9: the manual VM checklist, the Windows sections of the README and of the
  compatibility page (spec 108, T9).

### Changed
- The compatibility page names Windows: installed per-user, tested by hand, not in the lab.

<a id="0.104.0"></a>
## [0.104.0] - 2026-12-14

### Added
- Windows support, step 8: complete uninstall (spec 108, T8).

<a id="0.103.0"></a>
## [0.103.0] - 2026-12-14

### Added
- Windows support, step 7: the portable ZIP (spec 108, T7).

<a id="0.102.0"></a>
## [0.102.0] - 2026-12-14

### Added
- Windows support, step 6: the Chocolatey package (spec 108, T6).

<a id="0.101.0"></a>
## [0.101.0] - 2026-12-14

### Added
- Windows support, step 5: the winget manifest renderer (spec 108, T5).

<a id="0.100.2"></a>
## [0.100.2] - 2026-12-14

### Fixed
- `build_setup.py` resolves the output folder and the Inno Setup compiler to absolute paths, so
  Inno Setup finds the engine folder instead of looking for it under `packaging/windows/` when the
  output folder is given as a relative path (spec 108, T4).

<a id="0.100.1"></a>
## [0.100.1] - 2026-12-13

### Fixed
- The payload build uses forward slashes for the relative paths it reads, so `npm run build` works on
  Windows, where a backslash in a page script name reached esbuild as part of its global name (spec 108).

<a id="0.100.0"></a>
## [0.100.0] - 2026-12-13

### Added
- Windows support, step 4: the PyInstaller build and the per-user Inno Setup script (spec 108, T4).

<a id="0.99.0"></a>
## [0.99.0] - 2026-12-13

### Added
- Windows support, step 3: Vivaldi detection and the Run key update hook (spec 108, T3).

<a id="0.98.1"></a>
## [0.98.1] - 2026-12-13

### Fixed
- Two tries to close the placement gap of the floating address popups on Vivaldi 8.4: the popup margin of
  Vivaldi is dropped, and the bookmark popup is read again when its enter transition ends. Both are kept only
  if the lab shows the gap gone and nothing else moved (spec 080, Q-25, issue #502).

<a id="0.98.0"></a>
## [0.98.0] - 2026-12-13

### Added
- Windows support, step 2: WindowsPlatform and the Windows branch of the platform factory (spec 108, T2)

<a id="0.97.0"></a>
## [0.97.0] - 2026-12-13

### Added
- Windows support, step 1: platform abstraction. The installer package no longer needs `pwd`, `grp`, `os.getuid` or
  `os.geteuid` to be imported: the home of the invoking user, the administrator check and the process check now
  belong to the platform (spec 108, T1).

<a id="0.96.2"></a>
## [0.96.2] - 2026-12-12

### Fixed
- Vivaldi's native address popups are placed under their button and closed by Escape or an outside click on
  Vivaldi 8.4: the floating rule no longer depends on its anchor positioning, and neither the Escape handler
  nor the floating popup acts on a popup that is already leaving (spec 080, issue #502).

<a id="0.96.1"></a>
## [0.96.1] - 2026-12-12

### Fixed
- The live check of the extension shortcut opens its popup on the first click: the fixture extension is armed
  before the click, so the first click no longer only runs its `onClicked` handler and the popup no longer
  opens on the second click (spec 046).
- The settled-layout wait of the live checks waits for a quiet period on popups and buttons, so the popup is
  no longer read before it has reached its place under the shortcut (spec 046).

<a id="0.96.0"></a>
## [0.96.0] - 2026-12-12

### Added
- The report of the live run records how long each check took: `durationMs` in `report.json` and a `Time`
  column in `report.md` (spec 106).

<a id="0.95.0"></a>
## [0.95.0] - 2026-12-11

### Added
- The live run starts with the check `extension popup opens`. When it fails because the extension popup
  selector matched nothing or the popup did not attach, the twelve checks that need that popup are reported
  as `skipped`, with the cause, and are not run; any other failure of it skips nothing. The report, the lab
  table and gate of the live lab and the report of the snapshot watch count and list `skipped` apart from
  `pass` (specs 046, 106 and 047).

### Changed
- The live checks wait for the extension popup and for a settled layout instead of fixed pauses, and share one
  list of 40 tabs (spec 046).

<a id="0.94.1"></a>
## [0.94.1] - 2026-12-11

### Fixed
- On Vivaldi 8.4 an extension popup opened from the extension shortcut of the address field is found and
  placed under its shortcut again: a selector file for 8.4 names the popup, which lost its
  `extension-popup` class in that version (specs 078 and 081).

<a id="0.94.0"></a>
## [0.94.0] - 2026-12-11

### Added
- The `live-lab` workflow runs the live lab on Linux on demand for any branch, tag or commit: chosen
  scenarios several times, the full catalog if asked and the same runs on `main` for comparison, with a
  summary table that classifies each check and one artifact per run. The label `lab` on a pull request
  runs the scenarios of the specs it touches five times and the full catalog once, and keeps one comment
  with the result on the pull request; it never writes to an issue (spec 106).

<a id="0.93.5"></a>
## [0.93.5] - 2026-12-11

### Changed
- The nightly snapshot watch gives each channel 30 minutes for its live checks, within a 40 minute
  job, so the larger set of checks finishes instead of stopping at the old 13 minute limit (spec 047).

<a id="0.93.4"></a>
## [0.93.4] - 2026-12-11

### Fixed
- The address field in a tab bar at the top or at the bottom shows the copy link, the extension shortcut
  and the site controls buttons again, each reachable by a click; only a narrow bar on the left or on the
  right keeps the site controls button alone (spec 080, issue #468).

<a id="0.93.3"></a>
## [0.93.3] - 2026-12-11

### Fixed
- The live scenario of a popup window that follows its button while the tab list scrolls checks that the
  window stays placed at its button wherever the button is, now that the button stays fixed at the top of
  the sidebar, still checks that the list scrolled, and reports every placement and window instead of
  stopping at the first failure.

<a id="0.93.2"></a>
## [0.93.2] - 2026-12-11

### Fixed
- With the fixed top and bottom of the sidebar: opening the address field no longer scrolls the tab list
  to the top; the site info popup, the site settings window and the suggestion list are no longer covered
  by the Favorites; a single tab in the Breaking wave no longer lets the list scroll by 3 px; a tab
  scrolled into view no longer stops under the new tab button; and the sidebar measures its two ends
  only when they change size.

<a id="0.93.1"></a>
## [0.93.1] - 2026-12-11

### Fixed
- The live scenario of a workspace listed elsewhere takes the window out of the workspace it seeded and
  removes that workspace, its tabs and its bookmark, so tabs opened by later scenarios no longer land in
  it; the scenario that submits an address reverts the address field to the address of the tab, so a later
  click on the site info button no longer loads the submitted address (issue #519).

<a id="0.93.0"></a>
## [0.93.0] - 2026-12-11

### Changed
- The top and the bottom of the sidebar stay fixed while the tab list scrolls, as in Arc: the
  navigation buttons, the address field and the Favorites at the top, Library, the space switcher and
  the new tab button at the bottom, in every wave, expanded or compact, after a resize and after the
  tab bar changes side. The scroll bar runs only beside the list (spec 105, issue #530).

<a id="0.92.10"></a>
## [0.92.10] - 2026-12-11

### Fixed
- Live scenarios that drag the tab bar or move it give the bar back its width and its width preference,
  so a later scenario no longer finds a narrower bar without the bookmark button; the extension shortcut
  scenario resets the fixture extension first, so the action has no popup at its first click
  (issue #519).

<a id="0.92.9"></a>
## [0.92.9] - 2026-12-11

### Fixed
- The live selector check no longer reports `bookmarkButton` as missing in the default layout, where
  Vivaldi shows no bookmark button; the bookmark popup scenarios check it on an http page (issue #519).

<a id="0.92.8"></a>
## [0.92.8] - 2026-12-10

### Changed
- The VivArcDi app on macOS and the Debian menu entry show the VivArcDi mark instead of a purple
  square.

<a id="0.92.7"></a>
## [0.92.7] - 2026-12-10

### Fixed
- Escape closes Vivaldi's native site-info and bookmark popups again when Vivaldi leaves them open:
  after the key has been handled, VivArcDi presses the same native button that opened the popup. The
  leftover check of spec 080 passes on Vivaldi 8.3.4191.55 and later (issue #519).

<a id="0.92.6"></a>
## [0.92.6] - 2026-12-10

### Fixed
- The address panel stays under its field when the tab bar is caught between two widths: the field is
  corrected for a containing block that is not the viewport, so the info icon is no longer placed past
  the edge of the window.

<a id="0.92.5"></a>
## [0.92.5] - 2026-12-10

### Fixed
- Two live checks follow the sidebar transitions of spec 101: the Today title check reads the hover
  room of the minus badge instead of a transition that no longer runs, and the Clear bar check
  focuses the button and waits for a stable box before it reads the placement.

<a id="0.92.4"></a>
## [0.92.4] - 2026-12-10

### Changed
- The README mark is a band-aid over a white V on a red disc, with a sextant in the colours of Arc on
  its pad and two waves below, in place of the sidebar and tabs mark.

<a id="0.92.3"></a>
## [0.92.3] - 2026-12-10

### Changed
- The README and the repository show the VivArcDi mark, a navy tile with a sidebar of tab pills, a
  cream page and an amber Peek card, instead of the Arc symbol. The application icon is not changed.

<a id="0.92.2"></a>
## [0.92.2] - 2026-12-10

### Fixed
- A tab bar at the top or at the bottom shows its tabs again with VivArcDi installed. The place VivArcDi
  keeps for its sections was as wide as the window and pushed Vivaldi's tab strip out of a horizontal bar.
  VivArcDi now creates that place only while the bar is on the left or the right, reads the position from
  what Vivaldi sets, and follows a move of the bar without a restart. Vertical bars are unchanged. This
  also fixes the live check of the site window with the bar at the bottom (issues #501 and #502).

<a id="0.92.1"></a>
## [0.92.1] - 2026-12-10

### Fixed
- The live lab pins the Vivaldi window to the size its checks assume, records the window geometry in
  the report, and gives a fresh lab copy on macOS more time to start.

<a id="0.92.0"></a>
## [0.92.0] - 2026-12-10

### Changed
- A new release is created as not latest and becomes the latest one only when both the `.dmg` and the
  `.deb` are attached and its version is higher than the current one, so `/releases/latest` never
  points at a release with no files.
- When one package build fails, the other package is still attached to the release and published to
  its channel (tap or apt), and a re-run of the failed jobs or of all jobs attaches what is missing.
- The Homebrew tap no longer replaces a cask with an older version.

### Added
- An asset check reports each release that misses a package, after every release and once a day, for
  the releases from 0.92.0.

<a id="0.91.6"></a>
## [0.91.6] - 2026-12-10

### Fixed
- The live check of the extension shortcut waits until the popup window gives up before its second
  click, instead of closing that window with the click.

<a id="0.91.5"></a>
## [0.91.5] - 2026-12-10

### Fixed
- Specification 103 describes why a tab bar at the top or at the bottom shows no tabs with VivArcDi
  installed and what the fix has to do; the fix follows once the spec is approved.

<a id="0.91.4"></a>
## [0.91.4] - 2026-12-10

### Changed
- Spec 099 is approved with its design and tasks: releases will carry their packages, and a release
  is marked as the latest only when both files are attached.

<a id="0.91.3"></a>
## [0.91.3] - 2026-12-10

### Fixed
- The site controls panel and the Favorites grid make Vivaldi restyle 38% fewer elements: the
  panel's `:has()` rules, which had no subject of their own and invalidated the whole window,
  follow marks that the panel sets on its own elements, and the grid writes its layout once and
  only when the layout changes.

<a id="0.91.2"></a>
## [0.91.2] - 2026-12-10

### Fixed
- The sidebar makes Vivaldi restyle fewer elements while tabs are opened, closed and activated
  and the window is resized: the rules that tested the whole window or the tab bar with `:has()`
  now follow marks that VivArcDi sets only when the state changes, and the transitions of the
  sidebar animate only colors and opacity on hover, not sizes or the active tab.

<a id="0.91.1"></a>
## [0.91.1] - 2026-12-09

### Fixed
- The design of the public beta sets the repository topics with their own endpoint, not with the
  repository PATCH, which ignores them.

<a id="0.91.0"></a>
## [0.91.0] - 2026-12-09

### Changed
- The before/after recording of the README and the manual starts from a current stock Vivaldi, then
  shows Favorites, pinned tabs, folders, the space header, Peek, Little Arc, Today with its archive,
  Library taking in the panel bar, and a Picture-in-Picture window of a Meet-like page.

<a id="0.90.0"></a>
## [0.90.0] - 2026-12-09

### Changed
- The README splits the install by system and says, for macOS with Homebrew, macOS with the disk image
  and Debian, how each one installs and why.

<a id="0.89.1"></a>
## [0.89.1] - 2026-12-09

### Fixed
- Two nightly live checks no longer fail because of how they are written.

<a id="0.89.0"></a>
## [0.89.0] - 2026-12-08

### Added
- A draft specification so that every release carries its macOS and Debian packages.

<a id="0.88.2"></a>
## [0.88.2] - 2026-12-08

### Fixed
- The missing-features page no longer describes the Arc Light theme, which already ships.
- The features that already ship but are not yet verified are marked In progress, not missing.
- Two more items are listed as never coming, and the compatibility page lists the known problems.
- Vivaldi 8.3 stable is listed as supported; the 8.4 snapshot is best effort.

<a id="0.88.1"></a>
## [0.88.1] - 2026-12-08

### Fixed
- The compatibility page no longer calls Vivaldi 8.3 and 8.4 supported while live checks fail on them.

<a id="0.88.0"></a>
## [0.88.0] - 2026-12-08

### Added
- A README, a compatibility page and a missing-features page for a first-time visitor.
