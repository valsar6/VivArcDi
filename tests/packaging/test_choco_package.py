import contextlib
import hashlib
import io
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
CHOCOLATEY = REPO_ROOT / "packaging" / "windows" / "chocolatey"
WINGET = REPO_ROOT / "packaging" / "windows" / "winget"
sys.path.insert(0, str(CHOCOLATEY))
sys.path.insert(0, str(WINGET))

import build_choco
import render_manifest

VERSION = "9.8.7"
URL = f"https://github.com/valsar6/VivArcDi/releases/download/v{VERSION}/VivArcDi-{VERSION}-setup.exe"
NUSPEC = "vivarcdi.nuspec"
INSTALL_SCRIPT = "tools/chocolateyinstall.ps1"
UNINSTALL_SCRIPT = "tools/chocolateyuninstall.ps1"
VERIFICATION = "tools/VERIFICATION.txt"


class ChocoPackageCase(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        self.exe = self.root / f"VivArcDi-{VERSION}-setup.exe"
        self.exe.write_bytes(b"the final setup EXE of the release")
        self.out = self.root / "chocolatey"

    def render(self, version=VERSION, url=URL):
        build_choco.PackageRenderer(version, url, build_choco.sha256_of(self.exe)).write(self.out)
        return {
            path.relative_to(self.out).as_posix(): path.read_text(encoding="utf-8")
            for path in self.out.rglob("*")
            if path.is_file()
        }

    def sha256(self):
        return hashlib.sha256(self.exe.read_bytes()).hexdigest().upper()


class InstallScriptTest(ChocoPackageCase):
    def test_chocolatey_script_passes_the_checksum_and_silent_arguments(self):
        script = self.render()[INSTALL_SCRIPT]
        self.assertIn("/VERYSILENT", script)
        self.assertIn("validExitCodes = @(0)", script)
        self.assertIn(self.sha256(), script)
        for fragment in ("Install-ChocolateyPackage", "'vivarcdi'", "'exe'", "'sha256'", URL):
            with self.subTest(fragment):
                self.assertIn(fragment, script)
        self.assertNotIn("__URL__", script)
        self.assertNotIn("__CHECKSUM__", script)


class ChecksumTest(ChocoPackageCase):
    def test_chocolatey_checksum_matches_the_winget_renderer_and_sha256(self):
        files = self.render()
        rendered = build_choco.sha256_of(self.exe)
        self.assertIs(build_choco.sha256_of, render_manifest.sha256_of)
        self.assertEqual(rendered, render_manifest.Checksum.of_file(self.exe).text)
        self.assertEqual(rendered, self.sha256())
        self.assertIn(rendered, files[INSTALL_SCRIPT])
        self.assertIn(rendered, files[VERIFICATION])


class NuspecTest(ChocoPackageCase):
    def test_nuspec_carries_the_package_version_and_id(self):
        version = build_choco.read_version(REPO_ROOT)
        nuspec = self.render(version=version, url=build_choco.release_url(version))[NUSPEC]
        self.assertIn("<id>vivarcdi</id>", nuspec)
        self.assertIn(f"<version>{version}</version>", nuspec)
        self.assertIn("<authors>valsar6</authors>", nuspec)
        self.assertIn("<projectUrl>https://github.com/valsar6/VivArcDi</projectUrl>", nuspec)
        self.assertIn("<tags>vivaldi browser arc mod</tags>", nuspec)
        self.assertIn("MIT", nuspec)
        self.assertNotIn("__VERSION__", nuspec)


class UninstallScriptTest(ChocoPackageCase):
    def test_uninstall_script_runs_the_inno_uninstaller_and_tolerates_a_missing_one(self):
        script = self.render()[UNINSTALL_SCRIPT]
        self.assertIn("unins000.exe", script)
        self.assertIn("/VERYSILENT", script)
        self.assertIn("validExitCodes = @(0)", script)
        self.assertIn("Test-Path", script)
        self.assertIn("exit 0", script)


class VerificationTest(ChocoPackageCase):
    def test_verification_file_names_the_url_and_the_checksum(self):
        verification = self.render()[VERIFICATION]
        self.assertIn(URL, verification)
        self.assertIn(self.sha256(), verification)
        self.assertIn("Get-FileHash", verification)


class MissingChocoTest(ChocoPackageCase):
    def test_missing_choco_is_reported(self):
        packer = build_choco.ChocoPacker(which=lambda name: None)
        with self.assertRaises(build_choco.ChocoError) as raised:
            packer.choco_path()
        self.assertIn("Chocolatey", str(raised.exception))

    def test_main_reports_a_missing_choco(self):
        error = io.StringIO()
        with contextlib.redirect_stderr(error):
            code = build_choco.main(
                ["--exe", str(self.exe), "--url", URL, "--out", str(self.out)], which=lambda name: None
            )
        self.assertEqual(code, 1)
        self.assertIn("Chocolatey", error.getvalue())
        self.assertFalse(self.out.exists())


if __name__ == "__main__":
    unittest.main()
