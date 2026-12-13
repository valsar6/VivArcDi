from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass


def current_uid() -> int:
    """The numeric id of the current user; raises NotImplementedError where the system has none."""
    getuid = getattr(os, "getuid", None)
    if getuid is None:
        raise NotImplementedError("This system has no numeric user ids")
    return getuid()


@dataclass(frozen=True)
class CommandResult:
    """Outcome of an external command."""

    returncode: int
    stdout: str
    stderr: str

    @property
    def ok(self) -> bool:
        """True when the command exited with status 0."""
        return self.returncode == 0


class CommandRunner:
    """Runs external commands. Tests replace it with a fake."""

    def run(self, args: list[str], timeout: float | None = None) -> CommandResult:
        """Run a command without a shell and capture its output.

        A missing executable is reported as return code 127, like a shell does.
        A timeout is reported as return code 124, like the timeout(1) command.
        """
        try:
            completed = subprocess.run(args, capture_output=True, text=True, check=False, timeout=timeout)
        except FileNotFoundError as error:
            return CommandResult(127, "", str(error))
        except subprocess.TimeoutExpired:
            return CommandResult(124, "", f"timed out after {timeout} s")
        return CommandResult(completed.returncode, completed.stdout, completed.stderr)
