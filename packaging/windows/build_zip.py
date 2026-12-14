from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

WINDOWS_FOLDER = Path(__file__).resolve().parent
REPO_ROOT = WINDOWS_FOLDER.parents[1]
ZIP_FOLDER = WINDOWS_FOLDER / "zip"
WINGET_FOLDER = WINDOWS_FOLDER / "winget"
sys.path.insert(0, str(WINGET_FOLDER))
sys.path.insert(0, str(WINDOWS_FOLDER))

from build_setup import EngineBuilder, SetupBuildError, read_version
from render_manifest import sha256_of

DIST_DIR = REPO_ROOT / "dist"
INSTALLER_DIR = REPO_ROOT / "installer"
ZIP_ROOT = "VivArcDi"
ENGINE_FOLDER = "engine"
PAYLOAD_FOLDER = "payload"
INSTALLER_FOLDER = "installer"
TEMPLATE_FILES = ("README.txt", "install.cmd", "uninstall.cmd")
IGNORED = shutil.ignore_patterns("__pycache__", "*.pyc")


class ZipBuildError(Exception):
    """The portable ZIP cannot be built, with a message that says what to do."""


class ZipTreeBuilder:
    """Assembles the folder the portable ZIP carries: engine, payload, installer and instructions."""

    def __init__(
        self,
        engine_folder: Path,
        dist_dir: Path = DIST_DIR,
        installer_dir: Path = INSTALLER_DIR,
        templates_dir: Path = ZIP_FOLDER,
    ):
        self._engine_folder = engine_folder
        self._dist_dir = dist_dir
        self._installer_dir = installer_dir
        self._templates_dir = templates_dir

    def build(self, tree: Path) -> Path:
        """Fill `tree` and return it. Raises ZipBuildError when dist/ has no build."""
        if not (self._dist_dir / "loader.js").is_file():
            raise ZipBuildError(f"{self._dist_dir} has no build. Run: npm ci && npm run build")
        root = tree / ZIP_ROOT
        shutil.copytree(self._engine_folder, root / ENGINE_FOLDER)
        shutil.copytree(self._dist_dir, root / PAYLOAD_FOLDER, ignore=IGNORED)
        shutil.copytree(self._installer_dir, root / INSTALLER_FOLDER, ignore=IGNORED)
        for name in TEMPLATE_FILES:
            shutil.copyfile(self._templates_dir / name, root / name)
        return tree


class PortableZip:
    """Turns the assembled tree into `VivArcDi-<version>-win.zip`."""

    def __init__(self, tree_builder: ZipTreeBuilder, version: str):
        self._tree_builder = tree_builder
        self._version = version

    def build(self, out_dir: Path) -> Path:
        """Write the ZIP in `out_dir` and return its path."""
        out_dir.mkdir(parents=True, exist_ok=True)
        target = out_dir / f"{ZIP_ROOT}-{self._version}-win.zip"
        with tempfile.TemporaryDirectory() as workspace:
            tree = self._tree_builder.build(Path(workspace) / "tree")
            self._write(tree, target)
        return target

    @staticmethod
    def _write(tree: Path, target: Path) -> None:
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(tree.rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(tree).as_posix())


def main(argv: list[str]) -> int:
    """Command line: build the ZIP and print its path and SHA-256, or return 1 with the reason."""
    parser = argparse.ArgumentParser(description="Build the VivArcDi portable Windows ZIP.")
    parser.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "build" / "windows",
        help="folder for the engine and the ZIP",
    )
    arguments = parser.parse_args(argv)
    out_dir = arguments.out.resolve()
    version = read_version(REPO_ROOT)
    try:
        engine_folder = EngineBuilder(out_dir, version).build()
        target = PortableZip(ZipTreeBuilder(engine_folder), version).build(out_dir)
    except (SetupBuildError, ZipBuildError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    print(target)
    print(sha256_of(target))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
