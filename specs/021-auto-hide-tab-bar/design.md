# 021 Auto-hide tab bar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Amended by | [097 Single-column sidebar](../097-single-column-sidebar/spec.md) (2026-12-08): the option `panel-bar.hideWithTabBar`, the `panelBar` selector and the panel bar rule go; the single column owns the panel bar. |

Written after the spec was approved on 2026-11-08; design approved by Tore on 2026-11-09, with the decisions on the open questions as written here. It says **how**; the spec says **what**.

## Approach

Vivaldi already hides and shows the tab bar (probe of 2026-11-09), so VivArcDi turns that on and tunes it.
Two parts, kept apart: the installer sets the preference (FR-1, FR-3), a stylesheet tunes the overlay
(FR-2).

1. **Preference.** The key is `vivaldi.auto_hide.tab_bar` (probe of 2026-11-09), written as `true` in the `options` object of
   `installer/vivarcdi/shortcuts.json` (the same data file, atomic write, backup and refusal-while-running as 014), so
   `shortcuts apply` covers it (AC-4). Only this key is written: choosing the "auto-hide" layout in Vivaldi rewrites about
   twenty preferences, which VivArcDi does not want to own. Task T1 checks that the key alone gives the native behavior
   and what Cmd/Ctrl+S does then; if it does not, the design falls back to `vivaldi.prefs.set` from the mod or to the full layout.
2. **Disabled.** `auto-hide.enabled` false in `config.json` makes `ShortcutTable` drop the auto-hide option
   from the table, so the profile value stays (AC-5). The installer already reads `config.json` for module options.
3. **Overlay tuning.** `styles/tab-bar-tuning.css` (from `tab-bar-tuning.scss`) styles
   `div.auto-hide-wrapper.left.has-tabbar` with CSS variables: `--vivarcdi-bar-width`, `--vivarcdi-bar-delay` (transition
   delay) and `--vivarcdi-bar-shadow`. A small module, `tab-bar-tuning`, writes the three variables from its
   options on `#browser`, like `ActivationMarker` writes its mark. The selector comes from the catalog
   (`autoHideWrapper`), not from the stylesheet text.

Rejected: an own edge watcher with `mousemove` (the native behavior is enough and Tore finds it almost perfect).

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `installer/vivarcdi/shortcuts.json` | The auto-hide option next to the shortcuts | Data |
| `installer/vivarcdi/shortcuts.py` `ShortcutTable` | Leaves the option out when `auto-hide.enabled` is false | Factory |
| `src/modules/tabbartuning/TabBarTuning.ts` | Writes the variables | Module |
| `src/styles/tab-bar-tuning.scss` | Overlay rules | |

## Vivaldi interface

Selectors added to `src/selectors/8.1.json`: `autoHideWrapper` (`div.auto-hide-wrapper.left`).
If a selector no longer matches, the native behavior stays and only the tuning is lost.

## Configuration

`config.json`: `auto-hide.enabled` true; `tab-bar-tuning` with `width` 268, `hideDelayMs` 150, `shadow` true.

## Risks

| Risk | Mitigation |
|---|---|
| The key alone does not give the native behavior, or Cmd/Ctrl+S stops working | T1 probe first; on a miss the design returns to Tore |
| The wrapper is hidden by another transform in a future Vivaldi | The watcher reads the bounding box, not a class; a miss leaves the panel bar visible |
| Vivaldi Sync restores the old preference | Same note as 014 after `apply` |
