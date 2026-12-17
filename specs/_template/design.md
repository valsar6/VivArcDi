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

When the feature presses a Vivaldi element right after a settling: the per-frame measurement, whether
an end signal exists, the limit and the duration, in isolation or in the full run (spec 109). Else
write "none".

## Configuration

Options added to `config.json`, with defaults.

## Risks

| Risk | Mitigation |
|---|---|
| … | … |
