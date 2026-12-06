# 093 Site controls open the site info: tasks

| | |
|---|---|
| Status | Approved by Tore, 2026-12-06 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `fix/site-controls-focus` from `origin/main` (patch bump, T6). Test-first: each `auto:` test is written and
seen to fail before the code; the `live:` scenario is written before the fix it proves. Every task ends green on its
own tests and on the part of `make check` it touches. Each task is one `vivarcdi-implementer` in its own worktree
from the same base commit and one commit, integrated with `git cherry-pick`. The live runs need a machine with
Vivaldi and a desktop session (spec 046): ask Tore before `npm run live`.

## Order and parallel work

```text
T1 trigger interval ---------+
T2 selector + AddressFieldBox test + SelectorCheck --+--> T4 lab run --> T5 docs --> T6 version
T3 live scenario (red first) ------------------------+
```

- **In parallel, own files, same base:** T1 (trigger and its test), T2 (selector JSON, its tests and the bar test) and
  T3 (the new scenario file).
- **Alone, after them:** T4 (lead, with Tore's agreement), then T5 and T6 (lead).
- T3 is red on the base commit by design (the bug of #424) and green after T1 and T2.
- No `manual` criterion: there is no Italian checklist task.

## Tasks

- [x] **T1. Trigger interval (AC-1 to AC-4).** Files `src/modules/addressactions/popups/AddressEditTrigger.ts` and
  `tests/modules/addressactions/popups/AddressEditTrigger.test.ts`. Tests first, verbatim: `address edit trigger
  ignores a focusin that follows an ignored press within the interval`; `address edit trigger opens on a focusin with
  no recent ignored press`; `address edit trigger clears the ignored mark and its timer`; `address edit trigger
  restarts the interval on a second ignored press`. Then export `IGNORE_FOCUS_MS = 300`, use it in `#markIgnored`,
  add `#clearMark` and call it from the timer, `stop()` and before each `open(field)`. The existing test `address
  edit popup opens over the pill without moving the layout` stays unchanged and green. Runs in parallel with T2, T3.
  Evidence: tests of `addressactions` pass.
- [x] **T2. Selector, its tests and the SelectorCheck (AC-5, AC-6, AC-7).** Files `src/selectors/8.1.json` (the value
  of the design), new `tests/modules/addressactions/AddressFieldBox.test.ts`, `AddressActionBar.test.ts`, and, if
  `tests/modules/addressactions/AddressActions.test.ts:55` is needed to cover the real selector, that fake (it keeps
  `#address-box` for the other tests; the real selector is read in the new file). Tests first, verbatim: `address
  field box selector does not use last-child`; `address actions keep their parent while the panel info button is in
  the field`; `address actions group stays in the dom while the address panel is open`. Then the selector change.
  The `SelectorCheck` of the state `address-in-tab-bar` (`tests/live/selector-states.json:34`, already mapped) must
  resolve `addressFieldBox` to one visible element: run it on the lab (`npm run live -- --only` the selector check,
  with Tore's agreement) or leave the result to T4 and say so in the commit. If the lab shows another structure,
  stop and report: the selector is the spec's Q-2 and changes only with Tore's answer. Runs in parallel with T1, T3.
  Evidence: tests of `addressactions` pass; the `SelectorCheck` waits for the lab run of T4.
- [x] **T3. Live scenario (AC-8).** New file
  `tests/live/scenarios/site-controls-open-the-site-info-in-the-expanded-compact-bar.live.ts`, `spec: '093'`, name
  `site controls open the site info in the expanded compact bar`, built as in the design. It reuses `addressActions.ts`,
  `addressPopups.ts`, `addressEdit.ts` and `compactBar.ts`; it adds no helper unless two of them need it. `LiveChecks`
  maps the name to spec `093` (its unit test must stay green). Run it on the base commit to see it fail for the
  symptom of #424 when Tore agrees. Runs in parallel with T1, T2.
  Evidence: live unit tests pass (175 of 175); the scenario is not yet run on the lab, T4.
- [x] **T4. Lab run (AC-8, AC-9).** Lead only, with Tore's agreement: `npm run live` for the new scenario and the four
  of AC-9 (`popup follows its button while the list scrolls`, `popup window is placed for the right, compact and
  bottom bars`, `site info popup floats above the page`, `site settings window is visible with a narrow bar`) and the
  `SelectorCheck`. Classify each failure (product, scenario, lab); a failure with another cause than #424 is reported,
  not fixed here.
  Evidence: lab Vivaldi 8.3.4191.52 on ab5892a3. `SelectorCheck` `addressFieldBox` passes. The AC-8 scenario passes
  and fails on a7edaceb with "site info open, address panel open, group gone". `site info popup floats above the
  page`, `site settings window is visible with a narrow bar` and `popup follows its button while the list scrolls`
  (with `--extension tests/live/fixtures/extension`) pass. `popup window is placed for the right, compact and bottom
  bars` passes right and compact and fails at `[bottom]` ("the site popup did not open after a click on its button
  of ours"): another cause, not fixed here. It fails the same with the selector change or the trigger change
  reverted and on 9a62f4ca; the popup is a child of `#browser` at the bottom bar, so `siteInfoPopup` matches nothing
  (spec 081 AC-18).
- [x] **T5. Docs.** Lead. `docs/architecture.md`, `address-actions` row: add the link to spec 093. Tick the open
  statuses in this file. Set the spec to `Implemented` only when the branch merges.
- [x] **T6. Version.** Lead, last. Read the version on `origin/main`, then patch bump (0.81.4 to 0.81.5 if nothing
  merged) in `package.json` and `installer/vivarcdi/__init__.py`, branch `fix/site-controls-focus`.
