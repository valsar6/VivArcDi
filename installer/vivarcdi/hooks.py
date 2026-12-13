from __future__ import annotations

import plistlib
import shlex
import subprocess
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Callable, Protocol

from .errors import HookRegistrationError
from .system import CommandResult, CommandRunner, current_uid


class UpdateHook(ABC):
    """Something that runs `reapply` after Vivaldi updates itself."""

    @abstractmethod
    def install(self, command: list[str]) -> None:
        """Register the hook so that it runs `command` after each Vivaldi update."""

    @abstractmethod
    def remove(self) -> None:
        """Unregister the hook. Does nothing when it is not installed."""

    @abstractmethod
    def is_installed(self) -> bool:
        """Return True when the hook is registered."""

    def is_loaded(self) -> bool:
        """True when the system has the hook loaded. The file alone is not enough."""
        return self.is_installed()

    @abstractmethod
    def describe(self) -> str:
        """One line telling the user what the hook is and where it lives."""

    def refresh(self, command: list[str]) -> bool:
        """Register the hook again when it runs something other than `command`. True when it did. Nothing by default."""
        return False


class AptHook(UpdateHook):
    """A DPkg::Post-Invoke rule: apt runs it after every package operation.

    `reapply` is cheap when nothing changed, so running it after unrelated
    upgrades is harmless.
    """

    def __init__(self, path: Path):
        self._path = path

    def install(self, command: list[str]) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        shell_command = shlex.join(command).replace('"', '\\"')
        self._path.write_text(f'DPkg::Post-Invoke {{ "{shell_command} || true"; }};\n')

    def remove(self) -> None:
        self._path.unlink(missing_ok=True)

    def is_installed(self) -> bool:
        return self._path.exists()

    def describe(self) -> str:
        return f"apt hook {self._path}"


class PackageTriggerHook(UpdateHook):
    """The dpkg trigger declared by the vivarcdi package: dpkg owns it, so there is nothing to manage."""

    def install(self, command: list[str]) -> None:
        pass

    def remove(self) -> None:
        pass

    def is_installed(self) -> bool:
        return True

    def describe(self) -> str:
        return "dpkg trigger of the vivarcdi package"


class LaunchAgentHook(UpdateHook):
    """A per-user launchd agent that watches the Vivaldi app bundles.

    launchd starts `reapply` when a watched folder changes, which happens when
    Vivaldi installs an update, and also every few hours as a safety net.
    With a `bundle_id`, macOS lists the agent under that app in Login Items.
    """

    LABEL = "io.github.valsar6.vivarcdi.reapply"
    SAFETY_INTERVAL_SECONDS = 6 * 60 * 60
    LAUNCHCTL_TIMEOUT_SECONDS = 5

    def __init__(
        self,
        agents_dir: Path,
        watch_paths: list[Path],
        runner: CommandRunner,
        uid_provider: Callable[[], int] | None = None,
        bundle_id: str | None = None,
    ):
        self._bundle_id = bundle_id
        self._path = agents_dir / f"{self.LABEL}.plist"
        self._watch_paths = watch_paths
        self._runner = runner
        self._uid_provider = uid_provider or current_uid

    def install(self, command: list[str]) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        agent = {
            "Label": self.LABEL,
            "ProgramArguments": command,
            "WatchPaths": [str(path) for path in self._watch_paths],
            "StartInterval": self.SAFETY_INTERVAL_SECONDS,
            "RunAtLoad": False,
        }
        if self._bundle_id:
            agent["AssociatedBundleIdentifiers"] = [self._bundle_id]
        self._unload()
        with self._path.open("wb") as file:
            plistlib.dump(agent, file)
        result = self._launchctl("bootstrap", self._domain, str(self._path))
        if not result.ok:
            output = result.stderr.strip() or "no error output"
            raise HookRegistrationError(f"launchctl bootstrap failed (exit code {result.returncode}): {output}")

    def remove(self) -> None:
        self._unload()
        self._path.unlink(missing_ok=True)

    def is_installed(self) -> bool:
        return self._path.exists()

    def is_loaded(self) -> bool:
        return self._launchctl("print", self._service_target()).ok

    def describe(self) -> str:
        return f"launchd agent {self._path}"

    def refresh(self, command: list[str]) -> bool:
        if self._path.exists() and self._registered_command() == command and self.is_loaded():
            return False
        self.install(command)
        return True

    def _registered_command(self) -> list[str] | None:
        try:
            return plistlib.loads(self._path.read_bytes()).get("ProgramArguments")
        except (plistlib.InvalidFileException, ValueError, OSError):
            return None

    @property
    def _domain(self) -> str:
        return f"gui/{self._uid_provider()}"

    def _service_target(self) -> str:
        return f"{self._domain}/{self.LABEL}"

    def _launchctl(self, *arguments: str) -> CommandResult:
        return self._runner.run(["launchctl", *arguments], timeout=self.LAUNCHCTL_TIMEOUT_SECONDS)

    def _unload(self) -> None:
        if self._path.exists():
            self._launchctl("bootout", self._domain, str(self._path))
        elif self.is_loaded():
            self._launchctl("bootout", self._service_target())


class RunKeyRegistry(Protocol):
    """The per-user Run key of the Windows registry, one string value per name."""

    def read(self, name: str) -> str | None:
        """The value stored under `name`, or None when there is none."""

    def write(self, name: str, data: str) -> None:
        """Store `data` under `name`, replacing any previous value."""

    def delete(self, name: str) -> None:
        """Remove the value `name`. Does nothing when there is none."""


class WindowsRunKeyRegistry:
    """HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run, read through winreg."""

    SUBKEY = r"Software\Microsoft\Windows\CurrentVersion\Run"

    def read(self, name: str) -> str | None:
        import winreg

        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, self.SUBKEY) as key:
                return str(winreg.QueryValueEx(key, name)[0])
        except FileNotFoundError:
            return None

    def write(self, name: str, data: str) -> None:
        import winreg

        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, self.SUBKEY) as key:
            winreg.SetValueEx(key, name, 0, winreg.REG_SZ, data)

    def delete(self, name: str) -> None:
        import winreg

        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, self.SUBKEY, 0, winreg.KEY_SET_VALUE) as key:
                winreg.DeleteValue(key, name)
        except FileNotFoundError:
            pass


class RunKeyHook(UpdateHook):
    """A per-user Run key value: Windows runs `reapply` at every logon, which reapplies VivArcDi after an update."""

    VALUE_NAME = "VivArcDi"

    def __init__(self, registry: RunKeyRegistry | None = None):
        self._registry = registry

    def install(self, command: list[str]) -> None:
        self._store.write(self.VALUE_NAME, subprocess.list2cmdline(command))

    def remove(self) -> None:
        self._store.delete(self.VALUE_NAME)

    def is_installed(self) -> bool:
        return self._store.read(self.VALUE_NAME) is not None

    def describe(self) -> str:
        return f"Run key value {self.VALUE_NAME} under HKCU\\{WindowsRunKeyRegistry.SUBKEY}"

    def refresh(self, command: list[str]) -> bool:
        if self._store.read(self.VALUE_NAME) == subprocess.list2cmdline(command):
            return False
        self.install(command)
        return True

    @property
    def _store(self) -> RunKeyRegistry:
        if self._registry is None:
            self._registry = WindowsRunKeyRegistry()
        return self._registry
