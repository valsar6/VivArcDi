from __future__ import annotations

import argparse
from pathlib import Path

from . import __version__
from .backup import BackupStore
from .commands import COMMANDS, Command, InstallerContext, InstallCommand, ReapplyCommand, ShortcutsCommand, ThemeCommand, THEME_APPLY, THEME_ASK, THEME_NEVER, UninstallCommand, WindowCommand
from .distribution import DIST_FOLDER, payload_root
from .errors import VivArcDiError
from .modes import MODES, CommandLineMode, InstallMode, mode_named
from .patching import InstallationPatcher
from .preferences import ShortcutTable
from .preferences_backup import PreferencesBackupStore
from .payload import PayloadDeployer
from .legacy_token import LegacyTokenFiles
from .platforms import Platform, PlatformFactory
from .profiles import ProfileLocator
from .prompt import ConsolePrompt
from .reporter import Reporter
from .running import ProcessGuard
from .shortcuts import ShortcutService
from .system import CommandRunner
from .theme import ThemeCatalog, ThemeService
from .window_patch import WindowHtmlPatcher

MODE_HELP = "who manages VivArcDi: the command line (cli), the macOS app (app) or the Debian package (deb)"
REPO_ROOT = payload_root()


def build_context(
    platform: Platform,
    reporter: Reporter,
    repo_root: Path = REPO_ROOT,
    background: bool = False,
    runner: CommandRunner | None = None,
    mode: InstallMode | None = None,
) -> InstallerContext:
    """Wire the installer services for a platform and an install mode.

    `background` is True when the update hook runs the command, not the user.
    `mode` defaults to the command line mode.
    """
    mode = mode or CommandLineMode()
    runner = runner or CommandRunner()
    data_dir = mode.data_dir(platform)
    reapply = mode.reapply_command(repo_root, data_dir)
    legacy_token = LegacyTokenFiles(data_dir)
    installations = InstallationPatcher(
        WindowHtmlPatcher(),
        PayloadDeployer(repo_root / DIST_FOLDER, __version__, legacy_token),
        BackupStore(data_dir / "backups"),
        mode.permission_advisor(platform),
    )
    shortcuts = ShortcutService(
        ProfileLocator(platform.profile_roots()),
        ShortcutTable.load(platform.modifier),
        PreferencesBackupStore(data_dir / "preferences-backups"),
        ProcessGuard(platform.process_names(), runner, platform.process_check_command),
        reporter,
    )
    theme = ThemeService(
        ProfileLocator(platform.profile_roots()),
        ThemeCatalog.load(),
        PreferencesBackupStore(data_dir / "preferences-backups"),
        ProcessGuard(platform.process_names(), runner, platform.process_check_command),
        reporter,
    )
    return InstallerContext(
        platform=platform,
        installations=installations,
        stager=mode.stager(repo_root, data_dir),
        hook=mode.update_hook(platform),
        reapply_command=[*reapply, "--quiet", "--background"],
        reporter=reporter,
        handoff=mode.reapply_handoff(platform, reapply),
        shortcuts=shortcuts,
        theme=theme,
        mode=mode,
        data_dir=data_dir,
        ownership=mode.ownership(platform, data_dir),
        takeover=mode.takeover(platform, data_dir, runner),
        legacy_token=legacy_token,
        outcome=mode.reapply_outcome(runner),
        background=background,
    )


def parse_arguments(argv: list[str]) -> argparse.Namespace:
    """Parse the command line: one subcommand plus an optional --quiet flag."""
    parser = argparse.ArgumentParser(prog="vivarcdi", description="Make Vivaldi behave like Arc.")
    parser.add_argument("--version", action="version", version=f"VivArcDi {__version__}")
    parser.add_argument("--mode", choices=[mode.name for mode in MODES], default="cli", help=MODE_HELP)
    subcommands = parser.add_subparsers(dest="command", required=True)
    for command in COMMANDS:
        subparser = subcommands.add_parser(command.name, help=command.help)
        subparser.add_argument("--quiet", action="store_true", help="print only warnings and errors")
        subparser.add_argument("--mode", choices=[mode.name for mode in MODES], default=argparse.SUPPRESS, help=MODE_HELP)
        if command.name == ReapplyCommand.name:
            subparser.add_argument("--background", action="store_true", help="run as the update hook")
        if command.name == UninstallCommand.name:
            subparser.add_argument(
                "--restore-shortcuts", action="store_true", help="also put back the saved keyboard shortcuts"
            )
        if command.name == WindowCommand.name:
            subparser.add_argument(
                "--needs-reapply", action="store_true", help="start with the message about a denied background reapply"
            )
        if isinstance(command, InstallCommand):
            subparser.add_argument("--yes", action="store_true", help="start with the VivArcDi Light theme without asking")
            subparser.add_argument("--theme", help="start with this VivArcDi theme without asking")
            subparser.add_argument("--no-theme", action="store_true", help="do not write or offer the VivArcDi themes")
            subparser.add_argument(
                "--allow-downgrade", action="store_true", help="install even when a newer VivArcDi is already installed"
            )
            subparser.add_argument(
                "--if-installed",
                action="store_true",
                help="do nothing when no Vivaldi build carries VivArcDi",
            )
        if isinstance(command, ThemeCommand):
            subparser.add_argument("action", choices=command.actions, help="what to do with the theme")
            subparser.add_argument("--dry-run", action="store_true", help="print the changes and write nothing")
            subparser.add_argument("--keys", action="store_true", help="status: print the theme key names and ids")
            subparser.add_argument("--theme", help="apply: the theme to select (default: the light theme)")
        if isinstance(command, ShortcutsCommand):
            subparser.add_argument("action", choices=command.actions, help="what to do with the shortcuts")
            subparser.add_argument("--dry-run", action="store_true", help="print the differences and change nothing")
    return parser.parse_args(argv)


def theme_choice(arguments: argparse.Namespace) -> str:
    """What `install` does about the themes: never with --no-theme, apply with --yes or --theme, otherwise ask."""
    if getattr(arguments, "no_theme", False):
        return THEME_NEVER
    answered = getattr(arguments, "yes", False) or getattr(arguments, "theme", None) is not None
    return THEME_APPLY if answered else THEME_ASK


def is_root(platform: Platform) -> bool:
    """True when the installer runs with the administrator rights of this platform."""
    return platform.is_elevated()


def main(argv: list[str]) -> int:
    """Entry point. Returns the process exit code."""
    arguments = parse_arguments(argv)
    reporter = Reporter(quiet=arguments.quiet)
    command: Command = next(command for command in COMMANDS if command.name == arguments.command)
    try:
        platform = PlatformFactory().create()
        mode = mode_named(arguments.mode)
        if not mode.supports(platform):
            reporter.error(f"--mode {mode.name} is not for {platform.name}")
            return 1
        if command.needs_root and platform.requires_root and not is_root(platform):
            reporter.error(f"On {platform.name} run it with sudo: sudo python3 installer {command.name}")
            return 1
        if not platform.allows_root and is_root(platform):
            reporter.error(f"On {platform.name} run it without sudo: python3 installer {command.name}")
            return 1
        if command.refuses_root and is_root(platform):
            reporter.error(f"Run it without sudo, the profile belongs to you: python3 installer {command.name}")
            return 1
        context = build_context(
            platform, reporter, background=getattr(arguments, "background", False), mode=mode
        )
        context.shortcut_action = getattr(arguments, "action", "status")
        context.theme_action = context.shortcut_action
        context.show_keys = getattr(arguments, "keys", False)
        context.theme_choice = theme_choice(arguments)
        context.theme_id = getattr(arguments, "theme", None)
        context.profile_is_yours = not is_root(platform)
        context.prompt = ConsolePrompt()
        context.dry_run = getattr(arguments, "dry_run", False)
        context.restore_shortcuts = getattr(arguments, "restore_shortcuts", False)
        context.needs_reapply = getattr(arguments, "needs_reapply", False)
        context.allow_downgrade = getattr(arguments, "allow_downgrade", False)
        context.if_installed = getattr(arguments, "if_installed", False)
        return command.execute(context)
    except VivArcDiError as error:
        reporter.error(str(error))
        return 1
