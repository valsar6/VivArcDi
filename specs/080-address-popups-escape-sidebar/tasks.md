

## Amendment of 2026-12-16: a page focus before the native popup appears

Branch `fix/622-info-icon-trace`, patch bump (FR-23, AC-50).

- [x] **T47. Test first and the guard (AC-50).** The case in `tests/modules/addressactions/popups/PopupWindow.test.ts`
  fails on `main` (the window closes at the blur); `PopupWindow.#closeOnPageFocus` makes it pass. Done when the
  tests of `tests/modules/addressactions` and `tests/shared` pass, with `npm run typecheck` and `npm run lint`.
- [x] **T48. Lab (AC-25 of 082): not met, closed by Tore, 2026-12-16.** Runs 49790199285 to 49801298530 with
  `full=true`: the second press is gone, but the scenario `address edit popup info icon takes the press` still
  fails in the full run (Vivaldi gets the press and mounts no popup; the cause is not measured). Issue #622
  stays open; the guard ships alone.
