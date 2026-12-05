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

The shortcut works inside web pages too, and the website does not receive the key press. It does not on
the Start Page and on the other pages that refuse scripts, nor while the focus is in a frame embedded
in a page, in a web panel or in another view that is not a tab. A shortcut without `Mod` or `Alt`
works only while Vivaldi's interface has the focus.

To change the shortcut, edit the `shortcut` option of `settings-page` in `config.json`; the default is
`Mod+Alt+,`, where `Mod` is Cmd on macOS and Ctrl elsewhere. A value that is not valid is ignored and
the default is used.

A button at the end of the panel bar's icon toolbar opens the same page with a click; it shows the
icon of the current toolbar wave. See [The button in the panel bar](#the-button-in-the-panel-bar).

## The button in the panel bar

At the end of the icon toolbar of Vivaldi's panel bar, a VivArcDi button shows the icon of the
current toolbar wave.
Click it, or press Enter or Space while it has focus, to open VivArcDi Settings. It opens the same
page as the shortcut and shows the same notice when the page cannot be opened.

A small caret at the edge of the button opens the list of the four toolbar waves: Specchio d'acqua
(Still water), Increspatura (Ripple), Flutto (Swell) and Cavallone (Breaking wave). Each row has the
wave icon, the name and a small preview; a check marks the current wave, and **Open VivArcDi
Settings…** at the bottom opens the page. Choose a row to apply that wave at once. When your toolbar
buttons were changed by hand and match no wave, VivArcDi asks first with the same text as the
settings page and the **Replace my buttons** button, and keeps a copy. A choice closes the list,
returns the focus to the button and updates its icon. The arrow keys move between the rows, Enter
chooses, and Escape or a click outside closes the list; a click outside does not open the page.

The caret appears when the pointer is over the button and when the button or the caret has the
keyboard focus. It is always in the tab order, so the list is not mouse-only.

The `button` option of `settings-page` in `config.json` is `true` by default. Set it to `false` to
draw no button; the shortcut keeps working.

With the `toolbar-waves` module off, or in a private window where VivArcDi does not run it, the
button shows one neutral wave mark and no caret. A click still opens the page, and no notice appears.

## Sections

- **Tab bar**: the workspace icon option and the four toolbar waves, as cards. See
  [The tab bar](tab-bar.md) for what the waves change.
- **Themes**: the VivArcDi themes.
- **Website appearance**: Light, Dark or Auto for the websites you open. See
  [Website appearance](#website-appearance).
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

Through this channel the page can read and change only this preference and the
[website appearance](#website-appearance) one; it refuses any other.

## Website appearance

**Light** and **Dark** ask websites for that version; **Auto** is Vivaldi's own Auto, which follows the
system. Your theme, the colors of VivArcDi and the application icon do not change, and a website with
no dark version looks the same. It is Vivaldi's own preference, so Vivaldi's settings always agree. If
you turned on Vivaldi's experimental feature `VivaldiFollowTheme`, Auto follows the theme. In a private
window the choice is shown and disabled.
