# 109 Presses on elements Vivaldi is still settling: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-17; Q-1 to Q-6 answered "as recommended") |

It says **how**; the spec says **what**. Line references are those of `origin/main` `7cbce091`. No code
changes (FR-8): the work is two documentation edits.

## Approach

The rule is a procedure, not a class. It is written once in the Principles of
[CONTRIBUTING.md](../../CONTRIBUTING.md) (Q-2) and asked for in the design template
[specs/_template/design.md](../_template/design.md), so that every later `design.md` that presses a
Vivaldi element carries the measurement. No branch of the product code is touched: `AppearGate` stays
as it is (Q-1), `PanelBar.show` gets no gate (Q-4), the Library scenario keeps its private
`settleSignature` and `waitSettled` (Q-3).

Rejected: a shared gate class keyed on a class name (the second case has no signal); a section in
`specs/README.md` (the format file is not read when a design is written); a test that reads designs
for a measurement section (Q-5, brittle; the review is the gate).

## Components

| File | Change | Covers |
|---|---|---|
| `CONTRIBUTING.md` | One bullet "Press only what Vivaldi has settled" in Principles, after Clean Code | AC-1 to AC-4, FR-7 |
| `specs/_template/design.md` | A section "Pressed Vivaldi elements" before Configuration | AC-1, Q-2 |
| `specs/109-settled-press/spec.md`, `specs/README.md` | Status `Approved`, questions answered, index row | AC-5 |

### The bullet

Four sentences, in this order: measure per frame with `npm run live -- --probe <file>` and write the
result in `design.md` (FR-1, FR-2); with an end signal hold the press until it or a stated limit
(FR-3); without one add no delay by guess, a delay needs a captured failing timeline (FR-4); a lab
scenario waits for an unchanged signature for a stated time, 400 ms to start, and reports it when it
does not settle (FR-5, Q-6). It ends with the two examples and a link to the spec (FR-6): the popups
(080, `AppearGate`, measured: class `button-popup-appear-done`) and the Library panel (097, PR #631,
no end signal found, cause inferred). Details of what was measured stay in the spec's Today table
(NFR-1, NFR-2).

### The template section

A heading and one sentence: the per-frame measurement, whether an end signal exists, the limit and
the duration, in isolation or in the full run; "none" when the feature presses nothing during a
settling.

## Acceptance criteria to checks

| AC | Check |
|---|---|
| AC-1 | manual: the bullet and the template section ask for the measurement and its result |
| AC-2 | manual: the bullet has both branches |
| AC-3 | manual: the bullet names the unchanged signature and the report |
| AC-4 | manual: the bullet names the popups and the Library panel with measured and inferred |
| AC-5 | auto: `the spec folders and the index agree` in `tests/structure/SpecIndex.test.ts` |
| AC-6 | manual: `git diff --stat` lists only `CONTRIBUTING.md` and files under `specs/` |

AC-1 to AC-4 and AC-6 are one documentation review (T3).

## Risks

| Risk | Mitigation |
|---|---|
| The bullet grows into a chapter | NFR-2: the details stay in the spec; review checks the length |
| The rule is missed | Q-5: revisit with a check if it is missed twice |
| A claim goes beyond the measurements | NFR-1: the bullet marks the Library cause as inferred |
