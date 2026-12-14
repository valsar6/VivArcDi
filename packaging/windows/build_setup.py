from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable, Mapping, Optional

REPO_ROOT = Path(__file__).resolve().parents[2]
SPEC_FILE = Path(__file__).resolve().parent / "VivArcDi.spec"
ISS_FILE = Path(__file__).resolve().parent / "VivArcDi.iss"
ENGINE_NAME = "vivarcdi-setup-engine"
ENGINE_EXE = f"{ENGINE_NAME}.exe"
ISCC_NAME = "ISCC.exe"
ISCC_VARIABLE = "ISCC"

Runner = Callable[..., subprocess.CompletedProcess]
Which = Callable[[str], Optional[str]]


class SetupBuildError(Exception):
    """The setup EXE cannot be built, with a message that says what to do."""


def read_version(repo_root: Path = REPO_ROOT) -> str:
    """The version in `package.json`, which is the single source of the setup version."""
    return json.loads((repo_root / "package.json").read_text())["version"]


def iscc_from_environment(environ: Mapping[str, str] | None = None) -> Path | None:
    """The compiler path in `$ISCC`, when it is set."""
    value = (os.environ if environ is None else environ).get(ISCC_VARIABLE)
    return Path(value) if value else None


class EngineBuilder:
    """Freezes the setup engine and its payload with PyInstaller."""

    def __init__(
        self,
        work_dir: Path,
        version: str,
        repo_root: Path = REPO_ROOT,
        spec: Path = SPEC_FILE,
        run: Runner = subprocess.run,
    ):
        self._work_dir = work_dir
        self._version = version
        self._repo_root = repo_root
        self._spec = spec
        self._run = run

    @property
    def engine_folder(self) -> Path:
        """Where PyInstaller leaves the engine and its runtime files. Not `dist/`, which holds the payload."""
        return self._work_dir / "engine" / f"{ENGINE_NAME}-{self._version}"

    @property
    def engine_path(self) -> Path:
        """The engine executable inside `engine_folder`."""
        return self.engine_folder / ENGINE_EXE

    def command(self) -> list[str]:
        """The PyInstaller command line."""
        return [
            sys.executable,
            "-m",
            "PyInstaller",
            "--noconfirm",
            "--clean",
            "--distpath",
            str(self._work_dir / "engine"),
            "--workpath",
            str(self._work_dir / "work"),
            str(self._spec),
        ]

    def build(self) -> Path:
        """Run PyInstaller and return the engine folder. Raises SetupBuildError when the build fails."""
        if not (self._repo_root / "dist" / "loader.js").is_file():
            raise SetupBuildError(f"{self._repo_root / 'dist'} has no build. Run: npm ci && npm run build")
        try:
            self._run(self.command(), check=True, cwd=self._repo_root)
        except (subprocess.CalledProcessError, FileNotFoundError) as error:
            raise SetupBuildError(f"PyInstaller failed: {error}") from error
        if not self.engine_path.is_file():
            raise SetupBuildError(f"PyInstaller did not create {self.engine_path}")
        return self.engine_folder


class SetupCompiler:
    """Turns the engine into `VivArcDi-<version>-setup.exe` with the Inno Setup compiler."""

    def __init__(
        self,
        iss: Path = ISS_FILE,
        iscc: Path | None = None,
        run: Runner = subprocess.run,
        which: Which = shutil.which,
    ):
        self._iss = iss
        self._iscc = iscc
        self._run = run
        self._which = which

    def iscc_path(self) -> Path:
        """The compiler to run. Raises SetupBuildError when Inno Setup 6 is not installed."""
        if self._iscc is not None:
            return self._iscc
        found = self._which(ISCC_NAME)
        if found is None:
            raise SetupBuildError(
                f"{ISCC_NAME} (Inno Setup 6) was not found. Install Inno Setup 6, then pass --iscc "
                f"or set {ISCC_VARIABLE}."
            )
        return Path(found)

    def command(self, iscc: Path, engine_folder: Path, version: str, out_dir: Path) -> list[str]:
        """The ISCC command line that compiles the script with the engine and the version."""
        return [
            str(iscc),
            f"/DMyAppVersion={version}",
            f"/DEngineFolder={engine_folder}",
            f"/O{out_dir}",
            str(self._iss),
        ]

    def build(self, engine_folder: Path, version: str, out_dir: Path) -> Path:
        """Compile the script and return the setup EXE. Raises SetupBuildError when ISCC fails."""
        out_dir.mkdir(parents=True, exist_ok=True)
        target = out_dir / f"VivArcDi-{version}-setup.exe"
        try:
            self._run(
                self.command(self.iscc_path(), engine_folder, version, out_dir),
                check=True,
                cwd=self._iss.parent,
            )
        except (subprocess.CalledProcessError, FileNotFoundError) as error:
            raise SetupBuildError(f"ISCC failed: {error}") from error
        if not target.is_file():
            raise SetupBuildError(f"ISCC did not create {target}")
        return target


def main(argv: list[str]) -> int:
    """Command line: `build_setup.py --out <folder>` builds the engine and the setup EXE and prints its path."""
    parser = argparse.ArgumentParser(description="Build the VivArcDi Windows setup EXE.")
    parser.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "build" / "windows",
        help="folder for the engine and the setup EXE",
    )
    parser.add_argument(
        "--iscc",
        type=Path,
        default=None,
        help=f"path to {ISCC_NAME}, default ${ISCC_VARIABLE} or PATH",
    )
    arguments = parser.parse_args(argv)
    out_dir = arguments.out.resolve()
    iscc = arguments.iscc or iscc_from_environment()
    version = read_version(REPO_ROOT)
    builder = EngineBuilder(out_dir, version)
    compiler = SetupCompiler(iscc=iscc.resolve() if iscc is not None else None)
    try:
        compiler.iscc_path()
        engine_folder = builder.build()
        print(compiler.build(engine_folder, version, out_dir))
    except SetupBuildError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
