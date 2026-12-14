VivArcDi for Windows, portable ZIP
==================================

VivArcDi makes Vivaldi behave like Arc: workspace names, a compact tab bar, tab peeking and the
other fixes of the project.

Prerequisite
------------

Vivaldi must be installed for the current user. VivArcDi never asks for administrator rights and
never writes under %PROGRAMFILES%. A Vivaldi installed for all users cannot receive VivArcDi.

What is in this ZIP
-------------------

  engine\       the VivArcDi engine, an unsigned executable with its runtime files
  payload\      the files VivArcDi adds to Vivaldi, the same payload as the other platforms
  install.cmd   applies VivArcDi to Vivaldi
  uninstall.cmd removes VivArcDi and restores Vivaldi's window.html

How to apply
------------

1. Extract this ZIP to a folder you can write to.
2. Close Vivaldi.
3. Run install.cmd.
4. Open Vivaldi: VivArcDi is active.

Windows SmartScreen warns that the engine is unsigned. Choose "More info" and then "Run anyway" when
the ZIP comes from the VivArcDi release page.

How to undo
-----------

1. Close Vivaldi.
2. Run uninstall.cmd from the extracted folder.
3. VivArcDi is gone and Vivaldi keeps its original window.html.
4. uninstall.cmd removes the folder this ZIP was extracted to.

More
----

https://github.com/valsar6/VivArcDi
