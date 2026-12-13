import json
from pathlib import Path

from PyInstaller.utils.hooks import collect_submodules

ROOT = Path(SPECPATH).resolve().parents[1]
INSTALLER = ROOT / "installer"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
ENGINE_NAME = "vivarcdi-setup-engine"
EXCLUDED_MODULES = [
    "unittest",
    "pydoc",
    "doctest",
    "lib2to3",
    "xmlrpc",
    "sqlite3",
    "curses",
    "turtle",
    "idlelib",
    "test",
    "distutils",
    "setuptools",
    "pip",
]


def installer_files():
    sources = [path for path in INSTALLER.rglob("*") if path.is_file() and "__pycache__" not in path.parts]
    return [(str(path), str(path.parent.relative_to(ROOT))) for path in sorted(sources)]


DATAS = [
    (str(ROOT / "dist"), "dist"),
    (str(INSTALLER / "vivarcdi" / "shortcuts.json"), "vivarcdi"),
    (str(INSTALLER / "vivarcdi" / "theme.json"), "vivarcdi"),
    *installer_files(),
]

analysis = Analysis(
    [str(ROOT / "packaging" / "windows" / "app_main.py")],
    pathex=[str(INSTALLER)],
    datas=DATAS,
    hiddenimports=collect_submodules("vivarcdi"),
    excludes=EXCLUDED_MODULES,
)
archive = PYZ(analysis.pure)
executable = EXE(
    archive,
    analysis.scripts,
    [],
    exclude_binaries=True,
    name=ENGINE_NAME,
    console=True,
)
COLLECT(executable, analysis.binaries, analysis.datas, name=f"{ENGINE_NAME}-{VERSION}")
