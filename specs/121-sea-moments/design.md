# 121 Sea marks in the quiet moments: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |

## Approach

One class draws the three marks as inline `svg`, as `ArchiveIcon` does: shapes kept as data, a 48 by
48 box, `stroke: currentColor`, `aria-hidden`, no size of its own. Each place appends one. Rejected:
image files, which do not take the color of the text; CSS masks, which need a data URI per mark.

The shapes are those of the chart set of the mockup linked in the spec.

The settings page has no heading of its own today: its name is only the title of the tab. It gets an
`h1` "VivArcDi Settings" above the navigation, with the lighthouse.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/shared/icons/ChartMark.ts` | `buoy`, `spyglass` and `lighthouse` as `svg` elements | Factory |
| `src/modules/today/ArchiveList.ts` | The buoy above the empty text | — |
| `src/modules/folderpreview/PreviewPanelView.ts` | The spyglass above the empty text | — |
| `src/settings/settings.html`, `main.ts` | The heading and the lighthouse | — |
| `src/styles/today.scss`, `folder-preview.scss`, `settings-page.scss`, `_tokens.scss` | Size and centering | — |

## Vivaldi interface

None: every place is drawn by VivArcDi.

## Pressed Vivaldi elements

None.

## Configuration

None.

## Risks

| Risk | Mitigation |
|---|---|
| The mark makes a short panel taller than its room | 44 px at most; the live scenarios of the archive and of the folder panel run |
| The empty text is dimmed by `opacity`, so the mark is faint | T2 looks at it on a light and a dark skin |
