"""Prepares and deploys the lab Vivaldi of the live verification harness (spec 046).

The lab is a copy of an installed Vivaldi. After the copy is verified, the harness deploys the built
payload into its vivarcdi/ folder, so the copy holds what an install would; the next run's prepare
removes that folder before verifying the copy again. The installed Vivaldi the user browses with is
never patched.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Callable

INSTALLER_DIR = Path(__file__).resolve().parents[2] / "installer"
if str(INSTALLER_DIR) not in sys.path:
    sys.path.insert(0, str(INSTALLER_DIR))

from vivarcdi.errors import VivArcDiError
from vivarcdi.installation import VivaldiInstallation
from vivarcdi.payload import PayloadDeployer
from vivarcdi.platforms import Platform, PlatformFactory, WindowsPlatform
from vivarcdi.window_patch import WindowHtmlPatcher

DEFAULT_LAB_ROOT = Path.home() / ".cache" / "vivarcdi" / "lab"


class LabError(VivArcDiError):
    """The lab Vivaldi cannot be prepared."""


@dataclass(frozen=True)
class Layout:
    """Where a Vivaldi build sits below a platform root, and its executable inside it.

    The root is `/` on macOS and Debian, and `%LOCALAPPDATA%` on Windows.
    """

    folder: str
    executable: str


LAYOUTS = {
    "macOS": {
        "stable": Layout("Applications/Vivaldi.app", "Contents/MacOS/Vivaldi"),
        "snapshot": Layout("Applications/Vivaldi Snapshot.app", "Contents/MacOS/Vivaldi Snapshot"),
    },
    "Debian": {
        "stable": Layout("opt/vivaldi", "vivaldi"),
        "snapshot": Layout("opt/vivaldi-snapshot", "vivaldi-snapshot"),
    },
    "Windows": {
        "stable": Layout("Vivaldi", "Application/vivaldi.exe"),
        "snapshot": Layout("Vivaldi Snapshot", "Application/vivaldi.exe"),
    },
}


def copy_tree(source: Path, target: Path) -> None:
    """Copy a Vivaldi build: a tree copy on Windows, an APFS clone on macOS, modes and links elsewhere."""
    target.parent.mkdir(parents=True, exist_ok=True)
    if sys.platform == "win32":
        shutil.copytree(source, target, symlinks=True)
        return
    clone = ["cp", "-cR"] if sys.platform == "darwin" else ["cp", "-a"]
    subprocess.run([*clone, str(source), str(target)], check=True)


def verify_signature(copy: Path) -> None:
    """Refuse a macOS app bundle whose code signature no longer matches what Vivaldi shipped.

    Raises LabError with the reason given by codesign.
    """
    if copy.suffix != ".app":
        return
    result = subprocess.run(["codesign", "--verify", "--deep", "--strict", str(copy)], capture_output=True, text=True)
    if result.returncode != 0:
        reason = result.stderr.strip().splitlines()[0] if result.stderr.strip() else "unknown reason"
        raise LabError(f"The lab copy {copy} fails its code signature ({reason}); delete it and run again")


UPDATER_FILES = ("update_notifier.exe",)
STAGED_FILES = ("new_vivaldi.exe", "new_vivaldi_proxy.exe", "old_vivaldi.exe", "old_vivaldi_proxy.exe")


def file_version(executable: Path) -> str:
    """The file version a.b.c.d of a Windows executable, read from its version resource.

    Raises LabError when the resource cannot be read.
    """
    if sys.platform != "win32":
        raise LabError(f"The file version of {executable} can only be read on Windows")
    import ctypes
    from ctypes import wintypes

    reader = ctypes.WinDLL("version", use_last_error=True)
    path = str(executable)
    size = reader.GetFileVersionInfoSizeW(path, None)
    if not size:
        raise LabError(f"The file version of {executable} cannot be read: no version resource")
    data = ctypes.create_string_buffer(size)
    block = ctypes.c_void_p()
    length = wintypes.UINT()
    if not reader.GetFileVersionInfoW(path, 0, size, data) or not reader.VerQueryValueW(
        data, "\\", ctypes.byref(block), ctypes.byref(length)
    ):
        raise LabError(f"The file version of {executable} cannot be read")
    fixed = ctypes.cast(block, ctypes.POINTER(wintypes.DWORD * 4)).contents
    return f"{fixed[2] >> 16}.{fixed[2] & 0xFFFF}.{fixed[3] >> 16}.{fixed[3] & 0xFFFF}"


def strip_updates(application: Path, version: str) -> list[str]:
    """Delete the updater, the staged update files and every version folder but `version`; return their names."""
    removed = []
    for entry in sorted(application.iterdir()):
        is_version_folder = entry.is_dir() and WindowsPlatform.VERSION_FOLDER.fullmatch(entry.name)
        if entry.name in UPDATER_FILES + STAGED_FILES or (is_version_folder and entry.name != version):
            if entry.is_dir():
                shutil.rmtree(entry)
            else:
                os.remove(entry)
            removed.append(entry.name)
    return removed


class LabBuilder:
    """Copies one Vivaldi build into the lab folder and prepares it for the harness."""

    def __init__(
        self,
        source: Platform,
        platform_at: Callable[[Path], Platform],
        lab_root: Path,
        copier: Callable[[Path, Path], None] = copy_tree,
        verifier: Callable[[Path], None] = verify_signature,
        version_reader: Callable[[Path], str] = file_version,
    ):
        self._source = source
        self._platform_at = platform_at
        self._lab_root = lab_root
        self._copier = copier
        self._verifier = verifier
        self._version_reader = version_reader

    def prepare(self, channel: str, source_root: Path, version: str | None = None) -> dict:
        """Make sure the lab copy exists and carries no VivArcDi patch inherited from the installed build.

        `version` replaces the version the platform reads, for an unpacked package that dpkg does not know.
        Returns the executable, the Vivaldi version and the resources folder of the copy.
        Raises LabError when no build of the channel is installed, the target is not in the lab,
        or the copy fails its code signature.
        """
        layout = LAYOUTS[self._source.name][channel]
        notes: list[str] = []
        if isinstance(self._source, WindowsPlatform):
            running = self._running_version(source_root / layout.folder / layout.executable)
            if version is not None and version != running:
                notes.append(
                    f"the lab plan named {version}; the copy runs {running} as the package manager installed it"
                )
            version = running
        installation = self._installed(channel, version)
        lab_dir = self._lab_root / f"{channel}-{installation.version}"
        copy = lab_dir / layout.folder
        if not copy.exists():
            self._copier(source_root / layout.folder, copy)
        if isinstance(self._source, WindowsPlatform):
            removed = strip_updates((copy / layout.executable).parent, installation.version)
            if [name for name in removed if name not in UPDATER_FILES]:
                notes.append(f"removed a staged update from the lab copy: {', '.join(removed)}")
        target = self._lab_installation(lab_dir, channel, version)
        self._unpatch(target)
        self._verifier(copy)
        return {
            "executable": str(copy / layout.executable),
            "vivaldiVersion": target.version,
            "resourcesDir": str(target.resources_dir),
            "labDir": str(lab_dir),
            "notes": notes,
        }

    def _running_version(self, executable: Path) -> str:
        running = self._version_reader(executable)
        application = executable.parent
        if not (application / running / "resources" / "vivaldi" / "window.html").is_file():
            found = sorted(item.name for item in application.iterdir() if item.is_dir())
            raise LabError(
                f"The Vivaldi at {executable} runs {running}, but {application} holds no {running} folder "
                f"(found: {', '.join(found)})"
            )
        return running

    def deploy(self, lab_dir: Path, channel: str, version: str, dist: Path, payload_version: str) -> dict:
        """Deploy the built payload into the prepared copy; only inside the lab root.

        `version` is the Vivaldi version prepare reported, so build.json matches the verified copy.
        Returns the folder of the deployed payload.
        Raises LabError when the target is outside the lab, and InstallerError when dist was not built.
        """
        installation = self._lab_installation(lab_dir, channel, version)
        PayloadDeployer(dist, payload_version).deploy(installation)
        return {"payloadDir": str(installation.payload_dir)}

    def _installed(self, channel: str, version: str | None) -> VivaldiInstallation:
        found = [item for item in self._source.find_installations() if item.channel == channel]
        if not found:
            raise LabError(f"No Vivaldi {channel} installation was found")
        return with_version(found[-1], version)

    def _lab_installation(self, lab_dir: Path, channel: str, version: str | None) -> VivaldiInstallation:
        found = [item for item in self._platform_at(lab_dir).find_installations() if item.channel == channel]
        if not found:
            raise LabError(f"The lab copy in {lab_dir} holds no Vivaldi {channel}")
        installation = with_version(found[-1], version)
        if not installation.resources_dir.resolve().is_relative_to(self._lab_root.resolve()):
            raise LabError(f"{installation.resources_dir} is outside the lab, refusing to change it")
        return installation

    def _unpatch(self, installation: VivaldiInstallation) -> None:
        patcher = WindowHtmlPatcher()
        html = installation.window_html.read_text()
        if patcher.is_patched(html):
            installation.window_html.write_text(patcher.revert(html))
        if installation.payload_dir.exists():
            shutil.rmtree(installation.payload_dir)


def with_version(installation: VivaldiInstallation, version: str | None) -> VivaldiInstallation:
    """The installation with a known version instead of the one the platform read, when given."""
    return installation if version is None else replace(installation, version=version)


def platform_for(kind: type, root: Path) -> Platform:
    """A platform of `kind` rooted at `root`, built with the constructor that platform takes."""
    if issubclass(kind, WindowsPlatform):
        return kind(environ={"LOCALAPPDATA": str(root)}, home=Path.home())
    return kind(root=root)


def platform_at(kind: type) -> Callable[[Path], Platform]:
    """Factory of platforms of the same kind rooted at another folder."""
    return lambda root: platform_for(kind, root)


def main(argv: list[str]) -> int:
    """Command line: `prepare` or `deploy`; the deploy takes the copy, the built payload and its version."""
    parser = argparse.ArgumentParser(prog="lab.py")
    parser.add_argument("command", choices=["prepare", "deploy"])
    parser.add_argument("--channel", choices=["stable", "snapshot"], default="stable")
    parser.add_argument("--vivaldi", type=Path, default=Path("/"), help="root folder laid out like / with a Vivaldi build")
    parser.add_argument(
        "--version", help="Vivaldi version of the copy, for an unpacked build that dpkg does not know"
    )
    parser.add_argument("--lab", type=Path, default=DEFAULT_LAB_ROOT)
    parser.add_argument("--lab-dir", type=Path, help="lab folder that prepare reported")
    parser.add_argument("--dist", type=Path, help="built payload folder of the working tree")
    parser.add_argument("--payload-version", help="VivArcDi version written into the deployed build.json")
    args = parser.parse_args(argv)
    if args.command == "deploy":
        required = {
            "--lab-dir": args.lab_dir,
            "--version": args.version,
            "--dist": args.dist,
            "--payload-version": args.payload_version,
        }
        missing = [option for option, value in required.items() if value is None]
        if missing:
            parser.error(f"deploy requires {', '.join(missing)}")
    try:
        kind = type(PlatformFactory().create())
        builder = LabBuilder(platform_for(kind, args.vivaldi), platform_at(kind), args.lab)
        if args.command == "deploy":
            result = builder.deploy(args.lab_dir, args.channel, args.version, args.dist, args.payload_version)
        else:
            result = builder.prepare(args.channel, args.vivaldi, args.version)
        print(json.dumps(result))
    except VivArcDiError as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
