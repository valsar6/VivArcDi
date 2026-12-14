import contextlib
import hashlib
import io
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
WINGET = REPO_ROOT / "packaging" / "windows" / "winget"
sys.path.insert(0, str(WINGET))

import render_manifest

VERSION = "9.8.7"
URL_PREFIX = f"https://github.com/valsar6/VivArcDi/releases/download/v{VERSION}"
URL = f"{URL_PREFIX}/VivArcDi-{VERSION}-setup.exe"
VERSION_MANIFEST = "valsar6.VivArcDi.yaml"
INSTALLER_MANIFEST = "valsar6.VivArcDi.installer.yaml"
LOCALE_MANIFEST = "valsar6.VivArcDi.locale.en-US.yaml"


class WingetManifestCase(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        self.exe = self.root / f"VivArcDi-{VERSION}-setup.exe"
        self.exe.write_bytes(b"the final setup EXE of the release")
        self.out = self.root / "winget"

    def run_main(self, *arguments):
        output = io.StringIO()
        error = io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(error):
            code = render_manifest.main(list(arguments))
        return code, output.getvalue(), error.getvalue()

    def render(self, *arguments):
        code, _, _ = self.run_main(*arguments, "--out", str(self.out))
        self.assertEqual(code, 0)
        return {path.name: path.read_text(encoding="utf-8") for path in self.out.iterdir()}

    def render_from_exe(self):
        return self.render("--version", VERSION, "--exe", str(self.exe), "--url-prefix", URL_PREFIX)


class ChecksumTest(WingetManifestCase):
    def test_winget_manifest_carries_the_exe_checksum(self):
        files = self.render_from_exe()
        expected = hashlib.sha256(self.exe.read_bytes()).hexdigest().upper()
        installer = files[INSTALLER_MANIFEST]
        self.assertIn(f"InstallerSha256: {expected}\n", installer)
        self.assertRegex(installer, r"InstallerSha256: [0-9A-F]{64}\n")
        for field, value in (
            ("ManifestType", "installer"),
            ("InstallerType", "inno"),
            ("Scope", "user"),
            ("InstallerLocale", "en-US"),
            ("Architecture", "x64"),
            ("UpgradeBehavior", "install"),
        ):
            with self.subTest(field):
                self.assertIn(f"{field}: {value}\n", installer)


class ReleaseFieldsTest(WingetManifestCase):
    def test_winget_manifest_names_the_version_and_the_release_url(self):
        with self.subTest("url prefix"):
            files = self.render_from_exe()
            self.assertIn(f"InstallerUrl: {URL}\n", files[INSTALLER_MANIFEST])
            for name, text in files.items():
                with self.subTest(name):
                    self.assertIn(f"PackageVersion: {VERSION}\n", text)
                    self.assertIn("PackageIdentifier: valsar6.VivArcDi\n", text)
        with self.subTest("url"):
            out = self.root / "from-url"
            code, _, _ = self.run_main("--version", VERSION, "--exe", str(self.exe), "--url", URL, "--out", str(out))
            self.assertEqual(code, 0)
            self.assertIn(f"InstallerUrl: {URL}\n", (out / INSTALLER_MANIFEST).read_text(encoding="utf-8"))
        with self.subTest("given checksum"):
            out = self.root / "from-checksum"
            checksum = hashlib.sha256(self.exe.read_bytes()).hexdigest()
            code, _, _ = self.run_main(
                "--version", VERSION, "--sha256", checksum, "--url", URL, "--out", str(out)
            )
            self.assertEqual(code, 0)
            self.assertIn(
                f"InstallerSha256: {checksum.upper()}\n", (out / INSTALLER_MANIFEST).read_text(encoding="utf-8")
            )


class FailureTest(WingetManifestCase):
    def test_winget_manifest_refuses_a_missing_exe_and_a_bad_checksum(self):
        with self.subTest("missing exe"):
            code, _, error = self.run_main(
                "--version", VERSION, "--exe", str(self.root / "missing.exe"), "--url", URL, "--out", str(self.out)
            )
            self.assertEqual(code, 1)
            self.assertIn("missing.exe", error)
            self.assertFalse(self.out.exists())
        for checksum in ("deadbeef", "z" * 64, "0" * 63, "0" * 65):
            with self.subTest(checksum):
                code, _, error = self.run_main(
                    "--version", VERSION, "--sha256", checksum, "--url", URL, "--out", str(self.out)
                )
                self.assertEqual(code, 1)
                self.assertIn("SHA-256", error)
                self.assertFalse(self.out.exists())


class ManifestSetTest(WingetManifestCase):
    def test_winget_manifest_has_the_three_manifest_types(self):
        files = self.render_from_exe()
        expected = {
            VERSION_MANIFEST: "version",
            INSTALLER_MANIFEST: "installer",
            LOCALE_MANIFEST: "defaultLocale",
        }
        self.assertEqual(sorted(files), sorted(expected))
        for name, manifest_type in expected.items():
            with self.subTest(name):
                text = files[name]
                self.assertIn(f"ManifestType: {manifest_type}\n", text)
                self.assertIn("ManifestVersion: 1.6.0\n", text)
        self.assertIn("DefaultLocale: en-US\n", files[VERSION_MANIFEST])
        locale = files[LOCALE_MANIFEST]
        self.assertIn("PackageLocale: en-US\n", locale)
        self.assertIn("Publisher: VivArcDi contributors\n", locale)
        self.assertIn("PackageName: VivArcDi\n", locale)
        self.assertIn("License: MIT\n", locale)
        self.assertIn("PackageUrl: https://github.com/valsar6/VivArcDi\n", locale)


if __name__ == "__main__":
    unittest.main()
