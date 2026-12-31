# 096 Site controls panel: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-07 (merge of PR #474); amended 2026-12-08 (in chat), including T15 after Tore's approval of the Translate dialog |
| Amendment | 2026-12-30, [Faro](#amendment-of-2026-12-30-faro). Pending Tore's approval |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/site-controls-panel` from `origin/main` (minor version bump, T13). Test-first (NFR-5):
each `auto:` test is written and seen to fail before its code, with the name verbatim; the live scenario is
written before the feature. Every task ends green on its own tests, lint and type check. One implementer
per task, one commit each, integrated with `git cherry-pick`.

## Order and parallel work

```text
T1 probe (alone) -> T2 live scenario (alone)
T2 -> T3 extensions and sync-area storage -> T4 page tools and site settings
T2 -> T5 panel window and shell
T2 -> T9 native buttons, selectors, styles
T4 + T5 -> T6 page actions        T3 + T5 -> T7 extension grid        T4 + T5 -> T8 settings and footer
T6, T7, T8, T9 -> T10 wiring -> T11 existing scenarios -> T12 lab -> T13 docs and version -> T14 manual
T14 manual (unchanged items) and T15 Translate dialog (after its amendment) in either order
```

- **In parallel (own worktree, same base commit):** T3, T5 and T9; then T6, T7 and T8.
- **Alone:** T1, T2, T4 (it edits the same boot files as T3), T10, T11, T12.
- **Lead:** T1 (with Tore), T11's spec rows, T12 (with Tore), T13, T14.
- `npm run live` runs only with Tore's agreement.

## Tasks

- [x] **T1. Probe on the lab, answers Q-6.** Read-only probes with
  `npm run live -- --probe <file> --extension tests/live/fixtures/extension`, in a throwaway worktree; no
  call to `setEnabled`, `setSitePermission` or `overrideBlockingCategoryForDomain`. Measure:
  - Capture (Q-6): the DOM of `CaptureImages` (selector, which element takes `nativeClick`), that a click
    opens the selection, whether it is in the DOM with the status bar hidden (hide it by hand or in an
    uncommitted scenario), and, if not, the fallback command callable from `window.html`.
  - Share (Q-6): `typeof navigator.share` on Debian; if the lab cannot tell, Tore reads it on his Debian.
  - Field: where Translate, `.create-qr-code` and `.PwaInstallButton` sit, and every class of the items of
    `.toolbar-insideinput` (the UUID rule).
  - APIs: arguments and result shape (callback or promise) of `getSecurityInfo`,
    `getEffectiveBlockingCategories`, `overrideBlockingCategoryForDomain` (category values),
    `showSiteDataDialog`, `showExtensionOptions`, `generateQRCode`, `translatePage`. A call with a wrong
    argument type is expected to report the signature (Chromium behavior, not verified here).
  - The permission and setting strings of `getOverridesForSite`; the blocking group string.
  - The URL of Vivaldi's settings page of a site; the source of the interface language; whether a
    translated state can be read.
  - `chrome.management.getAll`: `type`, `installType` and the component extensions; `chrome.runtime.id`;
    its order against `getToolbarExtensions`, also with the fixture turned off; whether the fixture has a
    button in `.toolbar-extensions`.
  - `ClipboardItem` and `clipboard.write` in `window.html`; what a tab on a `mailto:` URL does.

  Record the results in `design.md` (replace each "unmeasured"), tick Q-6 in `spec.md` with Tore's answer.
  If a result contradicts an FR (no fallback command, Translate not identifiable), stop for Tore.

  Done on 2026-12-07 and 2026-12-08 (macOS lab and Debian container); Tore decided the Capture part and the
  amendments of 2026-12-08. What stayed unmeasured is under [Risks](design.md#risks).
- [x] **T2. Live scenario (red), AC-20.**
  `tests/live/scenarios/site-controls-panel-manages-the-fixture-extension.live.ts`, from
  [Live scenario hooks](design.md#live-scenario-hooks). It is expected to fail on the lab until the panel
  exists (not run yet); `make check` passes. The check `every live check has a scenario` needs it, so it
  lands with the approval of the spec.
- [x] **T3. Extensions and sync-area storage.** `installed`, `setEnabled`, `showExtensionOptions` in
  `BrowserExtensions`; the area name in `PersistentStorage`; `context.syncAreaStorage` through `VivArcDi`,
  `WindowServices`, `ModuleStarter` and `Module`; `PinnedExtensions`, `ExtensionList`. Tests first,
  including that an id that is not installed stays stored. `showExtensionOptions` takes the extension id and
  the window id. Update the method-list test of
  `BrowserExtensions` and add the key to `every stored JSON key reads through the shared reader`.
- [x] **T4. Page tools and site settings services.** `BrowserPageTools`, `BrowserSiteSettings` (with the
  signatures of the design) and their place in `ModuleContext`. Tests first, including that
  `chrome.contentSettings` is only read, that an unknown source language gives `auto`, and that a
  translation event with an error does not count as translated.
- [x] **T5. Panel window and shell (AC-1, AC-2, AC-17, AC-18).** `PopupKind` `'controls'`,
  `SiteControlsPopupWindow`, `SiteControlsPlacer`, `SiteControlsPanel` with section slots, `PanelMenu`,
  `PanelKeys`, `PanelTexts`, `PanelIcons`, and `tests/modules/addressactions/panel/fakes.ts`. All texts and
  icons of the design go in here, so T6 to T8 do not edit shared files. The focus returns only after
  Escape or the button (AC-17): the test also checks that an outside press and a tab change do not move it.
- [x] **T6. Page actions (AC-3, AC-4, AC-4a, AC-4b, AC-4c, AC-5).** `PageActionsRow` and the four actions;
  Capture without its button is disabled with "Capture needs the status bar" and writes no preference.
- [x] **T7. Extension grid (AC-7 to AC-10, AC-12 to AC-14).** `ExtensionGrid`, `ExtensionMenuItems`.
- [x] **T8. Site settings and footer (AC-16, AC-16a).** `SiteSettingsRows`, `PanelFooter`.
  The blocking row reloads the tab after a successful write only (FR-15), tested in both cases.
- [x] **T9. Native buttons, selectors, styles (AC-6).** `NativePageButtons`, the three selectors and their
  `selector-states.json` entries, `site-controls.scss` with its tokens and its `styles` entry, and a style
  test (no literal color, every rule from the root, a focus outline).
- [x] **T10. Wiring (AC-11, AC-15, AC-19).** `AddressActionSet` (panel window, one button and one popup
  window per pinned extension, cache), `AddressActions` (redraw from the cache, `NativePageButtons`,
  translated tabs from the events of `BrowserPageTools`), `AddressActionBar` (reused buttons), `AddressEditTrigger` (focus on our controls),
  `ExtensionShortcutAction` type, `extensionId` removed from options and config, `ExtensionChoice` and its
  tests removed, and the test changes listed in
  [SiteSettingsPopupWindow stays](design.md#sitesettingspopupwindow-stays). `make check` green.
- [x] **T11. Existing live scenarios.** Change the helpers and scenarios of
  [Live scenarios that change behavior](design.md#live-scenarios-that-change-behavior): open the site info
  through the 082 info icon, pin the fixture before using a shortcut. The lead first amends the rows of
  078, 080, 081 and 093 with Tore's agreement, so that `make check` stays green.
- [x] **T12. Lab run.** With Tore's agreement,
  `npm run live -- --extension tests/live/fixtures/extension --only 096`, then `--only 078`, `080`, `081`,
  `092`, `093`. In an uncommitted scenario or probe on the throwaway profile, check what the design leaves
  open: a lookup with `getOverridesForSite` without the port after a write for `https://example.com:443`,
  what `chrome.tabs.detectLanguage` returns, and whether `translatePage` accepts `getUILanguage()` as
  returned. A result against the design stops for Tore.

  Done on 2026-12-08 (Vivaldi 8.3.4191.52): 12 PASS, 17 FAIL. 096 and 093 pass. Most failures are the info
  icon of issue #478; two come from the focus return (fixed after Tore's decision, FR-13); two fail on
  `main` too. Results in [The lab run of T12](design.md#the-lab-run-of-t12).
- [x] **T13. Docs and version (lead).** `docs/architecture.md` (module row, selectors, the two new
  services, the `chrome.storage.sync` area, with no promise of sync), the manual where the address buttons are described, `README.md` if it names
  them, the `address-actions` text of the settings page if it no longer fits; read the version on
  `origin/main` right before and bump the minor in `package.json`, `package-lock.json` and
  `installer/vivarcdi/__init__.py`; `npm run release -- check --base origin/main --branch
  features/site-controls-panel`; `make check`.
- [ ] **T14. Checks of AC-21 to AC-23 on the lab.** Automatic since 2026-12-30: the live scenarios of the
  three criteria passed on GitHub (Linux, Vivaldi 8.3.4191.69). The scenarios also passed on macOS in a VM
  (Vivaldi 8.3.4191.64, 2026-12-30). Not covered: the share sheet of the system itself and a phone reading
  the QR code.
  - [x] Field under the pointer, Share and its menu, QR code and Copy image in light and dark, Translate
    and Show original, Capture, Escape on the narrow bar, the list of the extensions.
  - [ ] "Cookies and site data" opens a dialog that Escape closes. It opens nothing on the Linux lab:
    `vivaldi.sitePermissions.showSiteDataDialog(tabId, callback)` answers with no error, and no element
    and no X window appears. Cause unknown (issue #747). On macOS a second Vivaldi window of 448x200
    appears at the click and closes on Escape; its content was not seen.

- [x] **T15. Translate opens Vivaldi's dialog (AC-4b, AC-6, AC-5, Q-7, Q-8).** Branch
  `features/translate-dialog` from `origin/main`, minor bump read late. Steps in order:
  1. Red: rename the test to `translate opens the native translate dialog` in
     `tests/modules/addressactions/panel/TranslatePageAction.test.ts`; adjust `PageActionsRow.test.ts` and
     `pageActionFakes.ts`; update `tests/core/browser/BrowserPageTools.test.ts` and
     `tests/loader/VivArcDi.test.ts` for the removed methods.
  2. `TranslatePageAction`: close the panel, then `nativeClick` the button that
     `NativePageButtons.find(document)` returns; Show original still calls `revertTranslation`;
     `unavailable()` when the button or `revertTranslatePage` is missing (AC-5). `NativePageButtons.find`
     returns the inner `button` of the marked item (the wrapper holds no handler);
     `SiteControlsWindowBuilder` passes the finder to the page actions.
  3. `site-controls.scss`: hide the marked item with `visibility: hidden` and show its `.button-popup`,
     as measured in step 6; the style test covers it. The named buttons keep `display: none`.
  4. `BrowserPageTools`: remove `translate`, `sourceLanguage` and `interfaceLanguage`; `canTranslate`
     reads `revertTranslatePage` only; the JSDoc of `ModuleContext.pageTools` follows.
  5. `make check` green on the tests of the touched files.
  6. Lab, with Tore's agreement: a probe that `nativeClick` on the hidden button opens the
     `TranslatePopup`, whether it is a child of the button, and where it appears; then
     `npm run live -- --extension tests/live/fixtures/extension --only 096`. A result against Q-7 stops
     for Tore.

     Done on 2026-12-08 (Vivaldi 8.3.4191.52), with an uncommitted scenario that puts the address field
     in the tab bar (`withAddressInTabBar`) and loads German Wikipedia (UI en-US): the item is a
     `div.button-toolbar <uuid>` with an inner `button.ToolbarButton-Button`; a click on the wrapper does
     nothing, on the inner button it opens `.TranslatePopup` (300×235) as a child of the item, visible
     under the `visibility` rule. Follow-up code commit `7e0e0828` clicks the inner button. `--only 096`
     was not run.
     Run on 2026-12-30 (Vivaldi 8.3.4191.69): the dialog opens from the panel, translates and reverts.
  7. Docs and version as in T13; the manual item of T14 is checked with the dialog; the spec becomes
     `Implemented` with T14.
- [x] **T16. Direct run and the icons (AC-9, AC-10, AC-24, AC-24a, AC-25).** Branch
  `fix/site-controls-extensions`.
  1. `ExtensionIcon` in `src/modules/addressactions/` replaces `BrowserExtensions.iconUrl`, for the tiles and for the
     pinned buttons of the address field.
  2. `ExtensionGrid`: a click runs the extension, a right click opens the menu; Run leaves the menu.
  3. Live: `Driver.rightClick`, a 128 px icon in the fixture extension, the scenario of AC-25.
  4. Lab on Debian (8.3.4191.64) and Windows (8.3.4191.57) at `02c6b4f4` with `only=078;081;096`: 67 passed,
     0 failed on each.
- [x] **T17. The calm look and the island (AC-7, AC-14, AC-24b, AC-26, AC-27).** Same branch.
  1. `ExtensionIcon.exists` and `ExtensionIcon.island`, in the tiles and in the pinned buttons.
  2. The + button beside the title, six tiles per row, `PanelKeys` by six, an icon on every menu item, the
     setting rows on one line, the footer band.
  3. Look checked on Vivaldi 8.3.4191.64 in a macOS virtual machine, in the light and the dark theme.

## Amendment of 2026-12-30: Faro

Pending Tore's approval. From [the amended design](design.md#amendment-of-2026-12-30-faro). Branch
`features/site-controls-faro` from `origin/main`, **after the 082 and 119 work of 2026-12-30 is on `main`**;
minor bump read late. Test-first, one commit per task, each green on its own tests, lint and type check.

```text
T18 lab measurement -> T19 live scenarios (red) -> T20 services -> T21 shell and site section
T21 -> T22 site settings    T21 -> T23 extensions    T21 -> T24 page actions and footer
T22, T23, T24 -> T25 look -> T26 lab, docs, version -> T27 polish and audit
```

T22 to T24 may run in parallel; they add no style (T25) and no text or icon (T21).

- [x] **T18. Measure Q-9 and the blocking exceptions.** A temporary scenario on a throwaway branch, run on
  GitHub (`gh workflow run live-lab.yml`), never committed to the feature branch: set a permission
  exception, set `"default"`, read `getOverridesForSite`; set a blocking level for a hostname, read
  `getAllBlockingCategoryOverrides("ad_blocking")` (shape of an entry, also from a subdomain), remove it
  with two arguments, read again. Record the results in `design.md`. A result against the design stops for
  Tore.

  Done on 2026-12-30 (run 52815300006): all as designed; results in the design.
- [x] **T19. Live scenarios (red), AC-39 to AC-41,** and the fold in
  `site-controls-panel-manages-the-fixture-extension.live.ts`; helpers in `siteControls.ts`.

  Written before the code; not run on the lab until T26. The switch scenario expects a
  `[data-vivarcdi-track]` inside each switch, with the knob on its `::after`.
- [x] **T20. Services.** `BrowserSiteSettings`: `setPermission` and `showSiteData` return promises that
  reject on `lastError`; `removeBlocking`, `blockingExceptions`. Tests first.
- [x] **T21. Shell and site section (AC-2, AC-28, AC-29, AC-36 to AC-38).** Five slots, `SiteHeader`,
  `PanelStatus`, `PanelReason`, `dismissInner`, `AddressIcons.unlit`, every new text and icon,
  `SiteControlsWindowBuilder`. Rename the test of AC-2.

  Status line and visible reason are the shell's: T22 to T24 wire their own failures and disabled controls.
- [x] **T22. Site settings (AC-30 to AC-32).** `PermissionSwitch`, `BlockingSegments`, `ReloadBand`, Reset.
- [x] **T23. Extensions (AC-7, AC-8, AC-14, AC-33 to AC-35).** `ExtensionList.groups`, the fold, the heading,
  Manage, `PanelKeys` across groups, `menuPlace` and the overlay. Rename the test of AC-14.
- [x] **T24. Page actions and footer (AC-16, AC-36, AC-37).** QR toggle and `dismiss`, "Copied", the failures
  of the page actions, the footer. Rename the test of AC-16.
- [x] **T25. Look (AC-26, AC-27, FR-17, FR-27, FR-28).** `_water.scss` shared with `address-actions.scss`
  (its compiled rules do not change), `site-controls.scss`, tokens, `tests/styles/SiteControls.test.ts`
  (width 300 and the new hooks).
- [x] **T26. Lab, docs, version.** `live-lab.yml` with `only=096;082;119`, read with `lab_result.py`;
  `docs/architecture.md`, the manual and `CHANGELOG.md`; the spec's amendment row loses "not yet
  implemented"; bump the minor in `package.json`, `package-lock.json`, `installer/vivarcdi/__init__.py`;
  `.claude/automation/pr-ready.sh`.
- [x] **T27. `/impeccable polish` and `audit`** on the panel as built: 4.5:1 for text, 3:1 for icons, light
  and dark. What they change goes in the same branch, within the spec.

T14 is still open: its items for the panel are read against the amended panel.

## Amendment of 2026-12-31: the site data dialog on Linux

From [the amended design](design.md#amendment-of-2026-12-31-the-site-data-dialog-on-linux). Branch
`features/site-data-dialog` from `origin/main`; minor bump read late. Test-first, one commit per task.

```text
T28 measure -> T29 docs -> T30 tests (red) -> T31 services -> T32 dialog and footer -> T33 look -> T34 lab, docs, version -> T35 polish
```

- [x] **T28. Measure the site data API on Linux.** A temporary scenario on a throwaway branch, run on GitHub
  (`gh workflow run live-lab.yml`), never committed to the feature branch: `showSiteDataDialog` from the
  Vivaldi popup button, `getSiteData` with cookies and storages, `chrome.browsingData.remove` with `origins`,
  `vivaldi://settings/content/siteData`, `navigator.platform`; record the results in `design.md`. A result
  against the design stops for Tore.

  Done on 2026-12-30 and 2026-12-31 (runs 52850676261, 52853914186, 52866320747): all as designed; results in
  the design.
- [x] **T29. Spec, design and tasks.** This amendment, approved by Tore in chat on 2026-12-31.
- [x] **T30. Tests first (red).** `SiteDataDialog.test.ts` (AC-43 to AC-46), the Linux and other-platform
  cases in `PanelFooter.test.ts` (AC-42), the services in `tests/core/browser/BrowserSiteSettings.test.ts`,
  the style rules in `tests/styles/SiteControls.test.ts`, the live scenario of AC-47, and the dialog steps
  added to the readability and water scenarios (AC-48, AC-49); fakes updated for `getSiteData`, browsingData
  and the panel root.
- [x] **T31. Services (FR-32, NFR-7).** `BrowserSiteSettings`: `SiteDataSummary`, `siteData`, `clearSiteData`,
  `canClearSiteData`, the `browsingData` host; tests green.
- [x] **T32. Dialog, footer and builder (FR-30, FR-31, FR-33, FR-34).** `SiteDataDialog`, `PanelFooter` with
  the Linux choice, `PanelHost.root`, `SiteControlsWindowBuilder`, texts, icons, `dismissInner`.
- [x] **T33. Look (FR-35).** `site-controls.scss` and tokens: overlay, rows, buttons, reason, status, water,
  focus rings; style test.
- [x] **T34. Lab, docs, version.** `only=096`, read with `lab_result.py`; `CHANGELOG.md`, manual,
  `docs/architecture.md`; bump the minor in `package.json`, `package-lock.json`,
  `installer/vivarcdi/__init__.py`; tasks ticked; `pr-ready.sh`.

  Done on 2026-12-31 (run 52877263826): 13 scenarios, 61 checks passed. `pr-ready.sh` checks done by hand
  on minipicci (no Node there): version policy, lint, typecheck, tests of the touched sections, Python
  suites; 0.127.0.
- [x] **T35. `/impeccable polish` and `audit`** on the dialog as built: 4.5:1 text, 3:1 icons, light and dark.

  Done on 2026-12-31: states rendered from the compiled CSS and reviewed; alert text mix lowered to 60% so
  the 12 px alert status text reaches 4.5:1 in both themes (light 8.51:1, dark 4.92:1), measured live in the
  readability scenario; icons and all dialog text measured in light and dark.
