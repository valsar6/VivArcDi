# The settings page

[Back to the manual](README.md)

VivArcDi has a settings page of its own, in the style of Vivaldi's: a list of sections on the left,
and on the right uppercase headings with a rule, a short description, cards with a preview and a check
mark on the chosen one, and on/off switches in rounded cards, as in Arc's settings, each with a gray
explanation. It follows the light and the dark theme of Vivaldi.

## Open it

Press **Cmd+Alt+,** on macOS or **Ctrl+Alt+,** on Linux. The page opens in a tab named
**VivArcDi Settings**. The same page opens when you click the notice that VivArcDi shows at start when
two or more of its features failed.

To change the shortcut, edit the `shortcut` option of `settings-page` in `config.json`; the default is
`Mod+Alt+,`, where `Mod` is Cmd on macOS and Ctrl elsewhere. A value that is not valid is ignored and
the default is used.

## Sections

- **Tab bar**: the workspace icon option and the four toolbar waves, as cards. See
  [The tab bar](tab-bar.md) for what the waves change.
- **Themes**: the VivArcDi themes.
- **Features**: every feature of VivArcDi with a switch, in a card per group (sidebar, address bar,
  tabs, pages, system) and a small colored icon at the left of each row. A switch takes effect the
  next time Vivaldi starts.
- **Icon**: the VivArcDi application icons as cards, and the command that applies the chosen one. The
  page only shows the command and lets you copy it; it changes nothing.
- **Troubleshooting**: a diagnostic of the last start that you can copy into a report.

Your choices are kept in Vivaldi's own storage, on this computer. In a private window the page shows
them but saves nothing.

## Show only the icon of the workspace

A switch of the Tab bar section. On, the workspace button shows its icon without the name.
It sets Vivaldi's own preference, so the same option in Vivaldi's settings always agrees, and it works
with the tab bar on any side: VivArcDi hides the name itself where Vivaldi does not. The waves do not
change it. In a private window it is shown and disabled.

The page can read and change only this one preference of Vivaldi; it refuses any other.
