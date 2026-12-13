from __future__ import annotations

from typing import Callable

from .system import CommandRunner


def pgrep_command(name: str) -> list[str]:
    """The command that succeeds when a process with exactly this name exists."""
    return ["pgrep", "-x", name]


class ProcessGuard:
    """Tells whether Vivaldi is running, because it rewrites Preferences when it quits."""

    def __init__(
        self,
        process_names: list[str],
        runner: CommandRunner,
        check_command: Callable[[str], list[str]] = pgrep_command,
    ):
        self._process_names = process_names
        self._runner = runner
        self._check_command = check_command

    def is_running(self) -> bool:
        """True when a process with one of the Vivaldi names exists."""
        return any(self._runner.run(self._check_command(name)).ok for name in self._process_names)
