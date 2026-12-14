from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]
WINDOWS_FOLDER = REPO_ROOT / "packaging" / "windows"
WINGET_FOLDER = WINDOWS_FOLDER / "winget"
sys.path.insert(0, str(WINGET_FOLDER))
sys.path.insert(0, str(WINDOWS_FOLDER))

from build_setup import read_version
from render_manifest import sha256_of

CHOCO_NAME = "choco"
NUSPEC = "vivarcdi.nuspec"
INSTALL_SCRIPT = "tools/chocolateyinstall.ps1"
UNINSTALL_SCRIPT = "tools/chocolateyuninstall.ps1"
VERIFICATION = "tools/VERIFICATION.txt"
TEMPLATE_FILES = (NUSPEC, INSTALL_SCRIPT, UNINSTALL_SCRIPT, VERIFICATION)
URL_PLACEHOLDER = "__URL__"
CHECKSUM_PLACEHOLDER = "__CHECKSUM__"
VERSION_PLACEHOLDER = "__VERSION__"
ASSET_NAME = "VivArcDi-{version}-setup.exe"
RELEASE_PREFIX = "https://github.com/valsar6/VivArcDi/releases/download/v{version}"
TEMPLATE_FOLDER = Path(__file__).resolve().parent

Runner = Callable[..., subprocess.CompletedProcess]
Which = Callable[[str], Optional[str]]


class ChocoError(Exception):
    """The Chocolatey package cannot be built, with a message that says what to do."""


def checksum_of(path: Path) -> str:
    """The uppercase SHA-256 of the setup EXE. Raises ChocoError when it does not exist."""
    if not path.is_file():
        raise ChocoError(f"{path} does not exist: point --exe at the release setup EXE")
    return sha256_of(path)


def release_url(version: str) -> str:
    """The download URL of the setup EXE of the release tagged v<version>."""
    return f"{RELEASE_PREFIX.format(version=version)}/{ASSET_NAME.format(version=version)}"


class PackageRenderer:
    """Renders the Chocolatey package files from their templates."""

    def __init__(self, version: str, url: str, checksum: str, templates: Path = TEMPLATE_FOLDER):
        self._version = version
        self._url = url
        self._checksum = checksum
        self._templates = templates

    def files(self) -> dict[str, str]:
        """The rendered package text by relative file name."""
        replacements = {
            URL_PLACEHOLDER: self._url,
            CHECKSUM_PLACEHOLDER: self._checksum,
            VERSION_PLACEHOLDER: self._version,
        }
        rendered = {}
        for name in TEMPLATE_FILES:
            text = (self._templates / name).read_text(encoding="utf-8")
            for placeholder, value in replacements.items():
                text = text.replace(placeholder, value)
            rendered[name] = text
        return rendered

    def write(self, out_dir: Path) -> list[Path]:
        """Write the package files under `out_dir` and return their paths."""
        out_dir.mkdir(parents=True, exist_ok=True)
        paths = []
        for name, text in self.files().items():
            path = out_dir / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
            paths.append(path)
        return paths


class ChocoPacker:
    """Finds Chocolatey and packs the rendered package into a .nupkg."""

    def __init__(self, choco: Path | None = None, run: Runner = subprocess.run, which: Which = shutil.which):
        self._choco = choco
        self._run = run
        self._which = which

    def choco_path(self) -> Path:
        """The choco executable. Raises ChocoError when it is not installed."""
        if self._choco is not None:
            return self._choco
        found = self._which(CHOCO_NAME)
        if found is None:
            raise ChocoError(
                f"{CHOCO_NAME} (Chocolatey) was not found. Install Chocolatey, then pass --choco "
                "or add it to PATH."
            )
        return Path(found)

    def command(self, choco: Path) -> list[str]:
        """The choco pack command line, run inside the package folder."""
        return [str(choco), "pack", NUSPEC]

    def pack(self, choco: Path, folder: Path, version: str) -> Path:
        """Pack the rendered package and return the .nupkg. Raises ChocoError when choco fails."""
        try:
            self._run(self.command(choco), check=True, cwd=folder)
        except (subprocess.CalledProcessError, FileNotFoundError) as error:
            raise ChocoError(f"choco pack failed: {error}") from error
        target = folder / f"vivarcdi.{version}.nupkg"
        if not target.is_file():
            raise ChocoError(f"choco pack did not create {target}")
        return target


def main(argv: list[str], which: Which = shutil.which, run: Runner = subprocess.run) -> int:
    """Command line: render and pack the package, or return 1 with the reason."""
    parser = argparse.ArgumentParser(description="Render and pack the VivArcDi Chocolatey package.")
    parser.add_argument("--exe", type=Path, required=True, help="the release setup EXE, hashed here")
    parser.add_argument("--url", default=None, help="the download URL, default is the package.json release asset")
    parser.add_argument("--choco", type=Path, default=None, help="path to choco, default from PATH")
    parser.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "build" / "windows" / "chocolatey",
        help="folder for the rendered package and the .nupkg",
    )
    arguments = parser.parse_args(argv)
    packer = ChocoPacker(choco=arguments.choco, run=run, which=which)
    try:
        choco = packer.choco_path()
        version = read_version(REPO_ROOT)
        url = arguments.url or release_url(version)
        out_dir = arguments.out.resolve()
        PackageRenderer(version, url, checksum_of(arguments.exe.resolve())).write(out_dir)
        print(packer.pack(choco, out_dir, version))
    except (ChocoError, FileNotFoundError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
