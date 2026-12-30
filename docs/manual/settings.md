# The settings page

[Back to the manual](README.md)

VivArcDi has a settings page of its own. It wears the colors of the window it is in, gradient included,
and changes with them, without a reload. Four tabs hold the sections, and each theme, tab bar layout and
website appearance is a card with a small window drawn as the choice will make it; a ring and a check mark
show the chosen one.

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

A button at the end of the panel bar's icon toolbar and the **VivArcDi Settings** item of Library
open the same page with a click; both show the icon of the current toolbar wave. See
[The button in the panel bar](#the-button-in-the-panel-bar) and [The Library item](#the-library-item).

## The button in the panel bar

At the end of the icon toolbar of Vivaldi's panel bar, a VivArcDi button shows the icon of the
current toolbar wave.
Click it, or press Enter or Space while it has focus, to open VivArcDi Settings. It opens the same
page as the shortcut and shows the same notice when the page cannot be opened.

The button is drawn in a normal window, wherever Vivaldi shows the panel bar: with the tab bar at the
top, at the bottom or hidden, and with the `single-column` feature off. Where Library takes the place
of the panel bar (the tab bar on the left or the right), the button is hidden together with the bar.
A private window has no button.

A small caret at the edge of the button opens the list of the four toolbar waves: Specchio d'acqua
(Still water), Increspatura (Ripple), Flutto (Swell) and Cavallone (Breaking wave). Each row has the
wave icon, the name and a small preview; a check marks the current wave, and **Open VivArcDi
Settings…** at the bottom opens the page. Choose a row to apply that wave at once. When your toolbar
buttons were changed by hand and match no wave, VivArcDi asks first with the same text as the
settings page and the **Replace my buttons** button, and keeps a copy. Specchio d'acqua puts back the
buttons you had before the first wave, or Vivaldi's own: it asks only when changes you made after a
wave would be lost, and says so, because no copy of them is kept. A choice closes the list,
returns the focus to the button and updates its icon; from the Library item the menu stays open. The
arrow keys move between the rows, Enter chooses, and Escape or a click outside closes the list; a
click outside does not open the page.

The caret appears when the pointer is over the button and when the button or the caret has the
keyboard focus. It is always in the tab order, so the list is not mouse-only.

The `button` option of `settings-page` in `config.json` is `true` by default. Set it to `false` to
draw neither the button nor the Library item; the shortcut keeps working.

With the `toolbar-waves` module off, the button and the Library item show one neutral wave mark and
no caret. A click still opens the page, and no notice appears.

## The Library item

With the `single-column` feature on, Library holds **VivArcDi Settings** as its last item: the same
controls as the panel bar button, with the text beside the icon. Click it to open VivArcDi Settings
after the menu closes. Its caret opens the same list of the four toolbar waves beside the item, with
the Library menu still open; a chosen wave closes only the list. **Open VivArcDi Settings…** at the
bottom of the list closes the menu too. In a private window there is neither the panel bar button nor
this item: a private window's Library belongs to [incognito mode](incognito.md) and opens Vivaldi's
Downloads panel.

## Sections

The four tabs are at the top of the page, beside its name and a lighthouse. With the focus on a tab, the
left and right arrows, Home and End move between them.

**Look** holds what you can see:

- **Theme**: the VivArcDi themes, and the switch **Colors from the Vivaldi theme**, which gives the
  sidebar and this page the colors of the active Vivaldi theme; see [The Arc look](tab-bar.md#the-arc-look).
- **Tab bar**: the workspace icon option and the four toolbar waves. See
  [The tab bar](tab-bar.md) for what the waves change.
- **Websites**: Light, Dark or Auto for the websites you open. See [Websites](#websites).
- **App icon**: the VivArcDi application icons, and the command that applies the chosen one. The
  page only shows the command and lets you copy it; it changes nothing.

**Features** lists every feature of VivArcDi with a switch, by group (sidebar, address bar, tabs, pages,
system). A switch takes effect the next time Vivaldi starts. **Unread dot** (sidebar group) is the only
feature that starts off; see [Unread dot](tab-bar.md#unread-dot).

**Import from Arc** brings the Favorites, spaces, folders and pinned links of Arc into Vivaldi. See
[Import from Arc](#import-from-arc).

**Help** has a diagnostic of the last start that you can copy into a report.

## Find a setting

Type in **Find a setting**, at the top right. The page shows the options of every tab whose name or
description holds the text, and hides the others. **Clear search**, Escape or an empty field bring the
tabs back.

## Where your choices are kept

Your choices are kept in Vivaldi's own storage, on this computer. In a private window the page shows
them but saves nothing.

## Show only the icon of the workspace

A switch of the **Tab bar** section. On, the workspace button shows its icon without the name.
It sets Vivaldi's own preference, so the same option in Vivaldi's settings always agrees, and it works
with the tab bar on any side: VivArcDi hides the name itself where Vivaldi does not. The waves do not
change it. In a private window it is shown and disabled.

Through this channel the page can read and change only this preference and the
[website appearance](#websites) one; it refuses any other.

## Websites

**Light** and **Dark** ask websites for that version; **Auto** is Vivaldi's own Auto, which follows the
system. Your theme, the colors of VivArcDi and the application icon do not change, and a website with
no dark version looks the same. It is Vivaldi's own preference, so Vivaldi's settings always agree. If
you turned on Vivaldi's experimental feature `VivaldiFollowTheme`, Auto follows the theme. In a private
window the choice is shown and disabled.

## Import from Arc

Arc kept its sidebar in one file, `StorableSidebar.json`:

| System | Folder |
|---|---|
| macOS | `~/Library/Application Support/Arc/`; in the file dialog press Cmd+Shift+G and paste it |
| Windows | `%LOCALAPPDATA%\Packages\TheBrowserCompany.Arc_<id>\LocalCache\Local\Arc\` |
| Debian | None: copy the file from the Mac or PC where you used Arc |

Choose the file or drop it on the section. You see the Favorites and the spaces with what they hold, and
nothing is written until you press **Import**. Leave out what you do not need, and turn on **Also import
open tabs** to get the tabs below Arc's line in a folder of their own.

- The Favorites become links of the Favorites folder, and each space fills the folders of the workspace
  with its name. A pinned split view becomes a folder with its pages.
- A missing workspace is created by [the workspace sync](sync.md). Vivaldi moves to each new workspace, so
  come back to the settings tab for the result. If none appears, click an empty part of the tab bar. With
  the sync off, create a workspace with the same name and its folders appear in it.
- The import only adds. Import the same file again to add what is missing; what is there is skipped.
- **Undo** removes what the import added, except what you changed since. It works until you close the page
  or import again, and it keeps the workspaces and their colors.
- A workspace without a color takes the [theme color](tab-bar.md#theme-color) of its Arc space, with intensity and
  grain. This needs the workspace sync on; a color you chose is never changed.

The file is read on your computer and no copy is kept. The icons of the spaces, Easels, notes,
Boosts, passwords and history are not imported.

## Options in config.json

`src/config.json` (`config.json` in a release build) lists the stylesheets to load and the modules to enable:

```json
{
  "styles": ["styles/base.css", "styles/favorites.css"],
  "modules": {
    "activation-marker": { "enabled": true },
    "favorites-grid": { "enabled": true, "folder": "Favorites", "maxTiles": 12 },
    "pinned-tabs": { "enabled": true }
  }
}
```

After editing it in a release build, run [`install`](../commands.md) again. In a source checkout, run `make build`
first.

Every option has a default, and a module starts only when `enabled` is `true`. A value that an option
does not accept (the wrong type, a number out of its range, a name that is not among the choices) is
replaced by the default and leaves a warning in the console of `window.html`; an unknown option is
ignored with a warning.
