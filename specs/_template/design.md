# NNN Feature name: design

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |

Written only after the spec is `Approved`. It says **how**; the spec says **what**.

## Approach

The chosen solution in a few paragraphs, and the alternatives that were rejected with the reason.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/modules/<feature>/<Class>.ts` | … | … |

## Vivaldi interface

Selectors added to `src/selectors/<version>.json`, `data-vivarcdi-*` marks, private APIs used and
their fallback when missing.

## Pressed Vivaldi elements

If the feature presses a Vivaldi element right after a settling: the per-frame measurement (isolation or
full run), whether an end signal exists, its limit and duration (spec 109); else write "none".

## Configuration

Options added to `config.json`, with defaults.

## Risks

| Risk | Mitigation |
|---|---|
| … | … |
