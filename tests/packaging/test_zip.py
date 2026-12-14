import contextlib
import hashlib
import io
import shutil
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

REPO_ROOT = Path(__file__).resolve().parents[2]
PACKAGING = REPO_ROOT / "packaging" / "windows"
sys.path.insert(0, str(PACKAGING))

import build_zip
from build_setup import ENGINE_EXE, read_version
from build_zip import PortableZip, ZipBuildError, ZipTreeBuilder

VERSION = "9.8.7"
ZIP_ROOT = "VivArcDi"
README = f"{ZIP_ROOT}/README.txt"
INSTALL_SCRIPT = f"{ZIP_ROOT}/install.cmd"
UNINSTALL_SCRIPT = f"{ZIP_ROOT}/uninstall.cmd"


def make_fake_dist(root: Path) -> Path:
    dist = root / "dist"
    (dist / "core").mkdir(parents=True)
    (dist / "styles").mkdir()
    (dist / "loader.js").write_text("import './core/VivArcDi.js';\n")
    (dist / "core" / "VivArcDi.js").write_text("export class VivArcDi {}\n")
    (dist / "styles" / "tabs.css").write_text("body {}\n")
    return dist


def make_fake_engine(root: Path) -> Path:
    engine = root / "engine"
    (engine / "_internal").mkdir(parents=True)
    (engine / ENGINE_EXE).write_bytes(b"MZ the frozen engine")
    (engine / "_internal" / "python313.dll").write_bytes(b"runtime")
    return engine


class ZipCase(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        self.dist = make_fake_dist(self.root)
        self.engine = make_fake_engine(self.root)
        self.out = (self.root / "out").resolve()
        self.archive = PortableZip(self.tree_builder(), VERSION).build(self.out)

    def tree_builder(self) -> ZipTreeBuilder:
        return ZipTreeBuilder(self.engine, self.dist)

    def names(self) -> list[str]:
        with zipfile.ZipFile(self.archive) as archive:
            return archive.namelist()

    def read(self, name: str) -> str:
        with zipfile.ZipFile(self.archive) as archive:
            return archive.read(name).decode("utf-8")

    def payload(self) -> list[str]:
        prefix = f"{ZIP_ROOT}/payload/"
        return sorted(name[len(prefix) :] for name in self.names() if name.startswith(prefix))


class ArchiveNameTest(ZipCase):
    def test_archive_name_carries_the_package_json_version(self):
        version = read_version(REPO_ROOT)
        self.assertRegex(version, r"^\d+\.\d+\.\d+$")
        archive = PortableZip(self.tree_builder(), version).build(self.out)
        self.assertEqual(archive.name, f"VivArcDi-{version}-win.zip")


class ArchiveContentsTest(ZipCase):
    def test_portable_zip_holds_the_same_payload_as_dist(self):
        from_dist = sorted(path.relative_to(self.dist).as_posix() for path in self.dist.rglob("*") if path.is_file())
        self.assertEqual(self.payload(), from_dist)

    def test_archive_holds_engine_payload_and_instructions(self):
        names = self.names()
        with self.subTest("folders"):
            for prefix in (f"{ZIP_ROOT}/engine/", f"{ZIP_ROOT}/payload/"):
                self.assertTrue(any(name.startswith(prefix) for name in names), prefix)
        with self.subTest("instructions"):
            for name in (README, INSTALL_SCRIPT, UNINSTALL_SCRIPT):
                self.assertIn(name, names)
        with self.subTest("engine executable"):
            self.assertIn(f"{ZIP_ROOT}/engine/{ENGINE_EXE}", names)
        with self.subTest("no bytecode caches"):
            self.assertFalse(any("__pycache__" in name for name in names))
        with self.subTest("no installer sources"):
            self.assertFalse(any(name.startswith(f"{ZIP_ROOT}/installer/") for name in names))


class ReadmeTest(ZipCase):
    def test_readme_explains_smartscreen_no_elevation_and_the_repository(self):
        readme = self.read(README)
        for fragment in ("SmartScreen", "administrator rights", "%PROGRAMFILES%", INSTALL_SCRIPT.split("/")[-1]):
            self.assertIn(fragment, readme)
        self.assertIn("uninstall.cmd", readme)
        self.assertIn("https://github.com/valsar6/VivArcDi", readme)
        self.assertNotIn("winget", readme.lower())
        self.assertNotIn("choco", readme.lower())

    def test_readme_says_uninstall_removes_the_unzipped_folder(self):
        self.assertIn("removes the folder", self.read(README))


class ScriptsTest(ZipCase):
    def test_install_and_uninstall_scripts_call_the_engine(self):
        install = self.read(INSTALL_SCRIPT)
        uninstall = self.read(UNINSTALL_SCRIPT)
        with self.subTest("install"):
            self.assertEqual(install.splitlines()[0], "@echo off")
            self.assertIn(f'engine\\{ENGINE_EXE}" install', install)
            self.assertIn("exit /b", install)
        with self.subTest("uninstall"):
            self.assertEqual(uninstall.splitlines()[0], "@echo off")
            self.assertIn(f'engine\\{ENGINE_EXE}" uninstall', uninstall)
            self.assertIn("exit /b", uninstall)
        with self.subTest("no installer logic duplicated"):
            for script in (install, uninstall):
                self.assertNotIn("python", script.lower())

    def test_uninstall_script_removes_the_folder_it_runs_from(self):
        uninstall = self.read(UNINSTALL_SCRIPT)
        self.assertIn("rmdir /s /q", uninstall)
        self.assertIn("--vivarcdi-self-delete", uninstall)


class ChecksumTest(ZipCase):
    def test_printed_sha256_matches_the_archive_bytes(self):
        with patch.object(build_zip, "EngineBuilder") as engine_builder, patch.object(
            build_zip, "ZipTreeBuilder"
        ) as tree_builder:
            engine_builder.return_value.build.return_value = self.engine
            tree_builder.return_value = self.tree_builder()
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                code = build_zip.main(["--out", str(self.out)])
        self.assertEqual(code, 0)
        lines = output.getvalue().splitlines()
        version = read_version(REPO_ROOT)
        archive = self.out / f"VivArcDi-{version}-win.zip"
        self.assertEqual(Path(lines[0]), archive)
        self.assertEqual(lines[1], hashlib.sha256(archive.read_bytes()).hexdigest().upper())


class MissingPayloadTest(ZipCase):
    def test_missing_payload_is_refused(self):
        builder = ZipTreeBuilder(self.engine, self.root / "missing")
        with self.assertRaisesRegex(ZipBuildError, "npm run build"):
            builder.build(self.root / "again")


if __name__ == "__main__":
    unittest.main()
