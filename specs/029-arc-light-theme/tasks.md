# 029 Arc Light theme: tasks

Branch `features/arc-light-theme`, minor bump (0.23.0, because main is already at 0.22.0).

- [x] **T1.** `theme status --keys`: prints the theme keys and ids found in each profile, writes nothing. Tore runs it once; the Vivaldi interface table is corrected if needed. (Command done; Tore to run it.)
- [x] **T2.** `theme.json` and `ThemeService` apply, dry run, restore. AC-1 to AC-4.
- [x] **T3.** `ThemeCommand`, CLI and the install prompt with `--yes` and `--no-theme`. AC-8.
- [x] **T4.** `arclight` palette with gradient, default palette, stylesheet. AC-5, AC-9.
- [x] **T5.** `make check`, version 0.23.0, PR.
- [ ] **T6.** Manual checklist for Tore from AC-6 (`design-sidebar/verifica-tema-arc-light.md`).
- [ ] **T7.** Manual checks on macOS and Debian.

Amendment of 2026-12-27, branch `fix/themes-on-vivaldi-8-3`, patch bump:

- [x] **T8.** The values of the frame in `theme.json`. FR-6, AC-10.
- [x] **T9.** The theme schedule in `theme.py` and `ApplyThemeCommand`. FR-7, AC-11 to AC-14.
- [x] **T10.** The gradient behind the fixed ends in `column-scroll.scss`. FR-8, AC-15.
- [x] **T11.** The live scenario of AC-7.
