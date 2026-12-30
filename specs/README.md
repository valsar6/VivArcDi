# Specifications

Every feature of VivArcDi starts as a specification in this folder. The spec is the source of truth:
code implements it, tests prove it, and a change in behavior changes the spec first. The workflow and
its approval gates are in [CONTRIBUTING.md](../CONTRIBUTING.md#spec-driven-workflow).

## Index

| Spec | Phase | Status |
|---|---|---|
| [000 Foundations](000-foundations/spec.md) | 0 | Implemented |
| [001 Favorites grid](001-favorites-grid/spec.md) | 1 | Implemented |
| [002 Peek](002-peek/spec.md) | 2 | Implemented |
| [003 Favorites and pinned tabs](003-pinned-tabs-and-folders/spec.md) | 3 | Implemented |
| [004 Today tabs and keyboard](004-today-tabs-and-keyboard/spec.md) | 4 | Implemented |
| [005 Little Arc](005-little-arc/spec.md) | 5 | Implemented |
| [006 Versioning and releases](006-versioning-and-releases/spec.md) | Tooling | Implemented |
| [007 Reopen pinned tabs](007-reopen-pinned-tabs/spec.md) | 3 | Implemented |
| [008 Folder hover preview](008-folder-hover-preview/spec.md) | 3 | Implemented |
| [009 Bookmark folders in the tab bar](009-bookmark-folders-in-tab-bar/spec.md) | 3 | Implemented |
| [010 Folders per workspace](010-folders-per-workspace/spec.md) | 3 | Implemented |
| [011 Space header](011-space-header/spec.md) | 3 | Implemented |
| [012 Editable folders](012-editable-folders/spec.md) | 3 | Implemented |
| [013 Incognito mode](013-incognito-mode/spec.md) | 3 | Implemented |
| [014 Arc shortcuts](014-arc-shortcuts/spec.md) | 0 | Implemented |
| [015 Peek for new-tab links](015-peek-new-tab-links/spec.md) | 2 | Implemented |
| [016 Plug-and-play installer](016-plug-and-play-installer/spec.md) | 0 | Implemented |
| [017 Package managers](017-package-managers/spec.md) | 0 | Implemented |
| [018 Copy bookmarks into a workspace](018-copy-bookmarks-to-workspace/spec.md) | 3 | Implemented |
| [019 Space theme color](019-space-theme-color/spec.md) | 3 | Approved |
| [020 Drag a tab into the Favorites](020-drag-tab-to-favorites/spec.md) | 1 | Implemented |
| [021 Auto-hide tab bar](021-auto-hide-tab-bar/spec.md) | 3 | Approved |
| [022 Split from a dragged tab](022-split-from-drag/spec.md) | 2 | Approved |
| [023 Command panel with tab actions](023-command-panel/spec.md) | 5 | Draft |
| [024 Site boosts and zap](024-site-boosts-and-zap/spec.md) | 5 | Approved |
| [025 Annotated screenshots](025-annotated-screenshots/spec.md) | 5 | Approved |
| [026 Live folders](026-live-folders/spec.md) | 3 | Implemented |
| [027 Rename and re-icon pinned tabs](027-rename-pinned-tabs/spec.md) | 3 | Implemented |
| [028 Arc sidebar look](028-arc-sidebar-look/spec.md) | 3 | Implemented |
| [029 Arc Light theme](029-arc-light-theme/spec.md) | 3 | Implemented |
| [030 Workspace sync](030-workspace-sync/spec.md) | 3 | Implemented |
| [031 Pin and tile commands](031-pin-and-tile-commands/spec.md) | 3 | Implemented |
| [032 Compact tab bar](032-compact-tab-bar/spec.md) | 3 | Implemented |
| [033 Folder menu](033-folder-menu/spec.md) | 3 | Approved |
| [034 Module boundaries](034-module-boundaries/spec.md) | 0 | Implemented |
| [035 Core layout](035-core-layout/spec.md) | 0 | Implemented |
| [036 Module options](036-module-options/spec.md) | 0 | Implemented |
| [037 Versioned storage](037-versioned-storage/spec.md) | 0 | Implemented |
| [038 Page scripts](038-page-scripts/spec.md) | 0 | Implemented |
| [039 Boot self-check](039-boot-self-check/spec.md) | 0 | Implemented |
| [040 Live folders writes](040-live-folders-writes/spec.md) | 3 | Implemented |
| [041 Write outcome](041-write-outcome/spec.md) | 0 | Implemented |
| [042 vivExtData owner](042-vivextdata-owner/spec.md) | 0 | Implemented |
| [043 Sync robustness](043-sync-robustness/spec.md) | 3 | Implemented |
| [045 No downgrade](045-no-downgrade/spec.md) | 0 | Implemented |
| [046 Live verification](046-live-verification/spec.md) | Tooling | Implemented |
| [047 Snapshot watch](047-snapshot-watch/spec.md) | Tooling | Implemented |
| [048 GitHub token refused](048-github-token-refused/spec.md) | 3 | Implemented |
| [049 Review wait](049-review-wait/spec.md) | Tooling | Implemented |
| [050 Tab strip gap](050-tab-strip-gap/spec.md) | 3 | Implemented |
| [051 More Arc themes](051-more-themes/spec.md) | 3 | Implemented |
| [053 Single scroll](053-single-scroll/spec.md) | 3 | Implemented |
| [054 Call Picture in Picture](054-call-pip/spec.md) | 5 | Implemented |
| [055 Open a tile as a web panel](055-tile-web-panel/spec.md) | 3 | Implemented |
| [056 Menu of a saved tab](056-saved-tab-menu/spec.md) | 3 | Implemented |
| [057 Menu of a Favorites tile](057-tile-menu/spec.md) | 1 | Implemented |
| [058 Pinned tabs on Vivaldi 8.3](058-pinned-tabs-83/spec.md) | 3 | Implemented |
| [059 Pinned tabs and Favorites like Arc](059-pinned-tabs-arc/spec.md) | 3 | Implemented |
| [060 Clear bar and pinned tile unload](060-clear-bar-and-pinned-unload/spec.md) | 3 | Implemented |
| [061 Pinned minus UI](061-pinned-minus-ui/spec.md) | 3 | Implemented |
| [062 Minus on hover and open-link indent](062-minus-hover-and-indent/spec.md) | 3 | Implemented |
| [063 Minus closes folder link tabs](063-minus-closes-folder-tabs/spec.md) | 3 | Implemented |
| [064 Stable workspace view](064-stable-workspace-view/spec.md) | 3 | Implemented |
| [065 Little Arc under the sidebar](065-little-arc-under-sidebar/spec.md) | 5 | Implemented |
| [066 Arc close control and title space](066-arc-close-control/spec.md) | 3 | Implemented |
| [067 Clear line, its inset and centered titles](067-clear-line-and-titles/spec.md) | 3 | Implemented |
| [068 Shared page-message parser and timers](068-shared-page-messages-and-timers/spec.md) | 3 | Implemented |
| [069 Clear like Arc](069-clear-like-arc/spec.md) | 3 | Implemented |
| [070 Guards for the two couplings to Vivaldi's interface](070-vivaldi-coupling-guards/spec.md) | 3 | Implemented |
| [071 Clear archives the active tab too](071-clear-active-tab/spec.md) | 3 | Implemented |
| [072 Call Picture in Picture with the participants](072-call-pip-participants/spec.md) | 5 | Approved |
| [073 Today titles aligned like the folder rows](073-today-title-style/spec.md) | 3 | Implemented |
| [074 Toolbar waves](074-toolbar-waves/spec.md) | 3 | Approved |
| [075 VivArcDi Settings](075-settings-page/spec.md) | 3 | Implemented |
| [076 Compact Breaking wave](076-compact-breaking-wave/spec.md) | 3 | Approved |
| [077 Archive button as an icon](077-archive-icon/spec.md) | 3 | Approved |
| [078 Address field actions](078-url-pill-actions/spec.md) | 3 | Approved |
| [079 Application icon](079-app-icon/spec.md) | 3 | Draft |
| [080 Address field popups float above the sidebar](080-address-popups-escape-sidebar/spec.md) | 3 | Approved |
| [081 PopupWindow: popups of the address field live outside the sidebar](081-popup-window/spec.md) | 3 | Approved |
| [082 Address edit popup](082-address-edit-popup/spec.md) | 3 | Implemented |
| [083 The lab deploys the payload at the extension origin](083-lab-extension-origin/spec.md) | Tooling | Approved |
| [084 Updates keep the hook registered](084-update-keeps-the-hook/spec.md) | 0 | Implemented |
| [085 A VivArcDi Settings button in the panel bar](085-settings-button/spec.md) | 3 | Implemented |
| [086 brew upgrade applies the new payload](086-brew-upgrade-applies/spec.md) | 0 | Implemented |
| [087 A dropped tab keeps its Favorite link](087-favorite-pin-link/spec.md) | 1 | Implemented |
| [088 Workspace menu recovery](088-workspace-menu-recovery/spec.md) | 3 | Implemented |
| [089 Website appearance and night wave artwork](089-website-appearance/spec.md) | 3 | Implemented |
| [090 GitHub token refresh](090-github-token-refresh/spec.md) | 3 | Approved |
| [091 A test that keeps the spec index true](091-spec-index-test/spec.md) | Tooling | Implemented |
| [092 Deterministic live checks for popups, strip and compact bar](092-live-determinism/spec.md) | Tooling | Approved |
| [093 Site controls open the site info, not the address panel](093-site-controls-focus/spec.md) | 3 | Implemented |
| [094 Nested folders and folder icons](094-nested-folders/spec.md) | 3 | Approved |
| [095 Sea folder icons](095-sea-folder-icons/spec.md) | 3 | Implemented |
| [096 Site controls panel with the extensions](096-site-controls-panel/spec.md) | 3 | Approved |
| [097 Single-column sidebar](097-single-column-sidebar/spec.md) | 3 | Implemented |
| [098 Public beta](098-public-beta/spec.md) | Tooling | Approved |
| [099 Releases always carry their packages](099-release-assets/spec.md) | Tooling | Approved |
| [100 Strip overflow measures only when the tabs change](100-strip-overflow-cost/spec.md) | 3 | Superseded |
| [101 Fewer style recalculations in the sidebar](101-fewer-style-recalcs/spec.md) | 3 | Implemented |
| [102 Fewer whole-window style invalidations](102-whole-window-invalidations/spec.md) | 3 | Implemented |
| [103 Horizontal tab bars keep their tabs](103-horizontal-tab-bars/spec.md) | 3 | Approved |
| [104 Reader Mode first in the address pill](104-pill-page-actions/spec.md) | 3 | Draft |
| [105 Fixed top and bottom of the sidebar](105-fixed-sidebar-ends/spec.md) | 3 | Approved |
| [106 Live lab on demand in GitHub Actions](106-live-lab-on-demand/spec.md) | Tooling | Approved |
| [107 Arc integrations](107-arc-integrations/spec.md) | 5 | Draft |
| [108 Windows support](108-windows-support/spec.md) | Tooling | Implemented |
| [109 Presses on elements Vivaldi is still settling](109-settled-press/spec.md) | Tooling | Implemented |
| [110 Automate the manual acceptance criteria](110-automate-manual/spec.md) | Tooling | Implemented |
| [111 Agent triage of the snapshot watch issues](111-watch-triage/spec.md) | Tooling | Approved |
| [112 Restart Vivaldi on the same lab profile](112-restart-same-profile/spec.md) | Tooling | Approved |
| [113 Verify the snapshot watch issues after triage](113-watch-verify/spec.md) | Tooling | Approved |
| [114 Start the lab payload on the first launch without a reload](114-first-launch-no-reload/spec.md) | Tooling | Implemented |
| [115 Restart the lab Vivaldi on Windows after a full run](115-windows-restart-quit/spec.md) | Tooling | Implemented |
| [116 Unread dot on Favorite tiles](116-unread-dot/spec.md) | 5 | Implemented |
| [117 The sidebar follows the workspace Vivaldi shows](117-shown-workspace/spec.md) | 3 | Implemented |
| [118 Import from Arc](118-arc-import/spec.md) | 3 | Approved |
| [119 Clear icons in the address bar](119-address-bar-icons/spec.md) | 3 | Implemented |
| [120 Vivaldi theme skin and a readable sidebar](120-vivaldi-skin/spec.md) | 3 | Implemented |
| [121 Sea marks in the quiet moments](121-sea-moments/spec.md) | 3 | Implemented |
| [122 Text sizes and shadows in tokens](122-type-and-shadow-tokens/spec.md) | 3 | Implemented |
| [123 Theme colors and shared surfaces in tokens](123-theme-color-tokens/spec.md) | 3 | Implemented |
| [124 Settings gallery](124-settings-gallery/spec.md) | 3 | Implemented |

## Layout

```text
specs/
  _template/                copy this folder to start a new spec
  NNN-short-name/
    spec.md                 what and why: stories, behavior, requirements, acceptance criteria
    design.md               how: components, selectors, configuration, risks
    tasks.md                ordered checklist that implements the design
```

`NNN` is the next free number. `design.md` and `tasks.md` exist only once `spec.md` is approved.

## Status

| Status | Meaning |
|---|---|
| `Draft` | Being written or discussed. No code may depend on it. |
| `Approved` | Tore accepted it. Implementation may start. |
| `Implemented` | Merged in `main`; every acceptance criterion has a check. |
| `Superseded` | Replaced by another spec, linked from the header. |

The status sits in the header table of each file, next to the approval date. `tests/structure/SpecIndex.test.ts` checks the index against those headers.

## Acceptance criteria

Criteria use EARS (Easy Approach to Requirements Syntax), so each one reads as a single testable
sentence:

| Pattern | Template |
|---|---|
| Ubiquitous | THE *system* SHALL *response* |
| Event-driven | WHEN *trigger*, THE *system* SHALL *response* |
| State-driven | WHILE *state*, THE *system* SHALL *response* |
| Unwanted behavior | IF *condition*, THEN THE *system* SHALL *response* |
| Optional feature | WHERE *option is enabled*, THE *system* SHALL *response* |

Every criterion has an id (`AC-n`) and a check:

- `auto: <test name>` when an automated test proves it. The test keeps that name.
- `live: <scenario name>` when a real Vivaldi can prove it without a person: a scenario in
  `tests/live/scenarios/` with that exact `name` proves it on a lab Vivaldi with `npm run live`
  ([spec 046](046-live-verification/spec.md)). Prefer it to `manual` whenever the result can be read
  from the DOM, `chrome.tabs` or storage.
- `manual` only when nothing can be measured, for example a macOS permission dialog, with the reason
  beside it. How something looks is usually measurable: size, color, contrast, overlap.

Refer to a criterion from elsewhere as `<spec number>/<id>`, for example `001/AC-4`.

## Sources

- [Arc: features and behaviors to replicate](https://claude.ai/artifact/DatMo1dCfNV89fWfFSjVyr)
- [VivArcDi: strategy and roadmap](https://claude.ai/artifact/4JHR28H3euKSPbQZPNhY38)
- [Spec-driven development](https://www.thebcms.com/blog/spec-driven-development/)
