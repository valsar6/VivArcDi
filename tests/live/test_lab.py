import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "tests" / "installer"))
sys.path.insert(0, str(REPO / "scripts" / "live"))

from support import WINDOW_HTML, FakeRunner, make_debian_vivaldi, make_macos_vivaldi, make_payload_source, make_windows_vivaldi
from vivarcdi.installation import VivaldiInstallation
from vivarcdi.payload import PayloadDeployer
from vivarcdi.platforms import DebianPlatform, MacOSPlatform, WindowsPlatform
from vivarcdi.system import CommandResult
from vivarcdi.window_patch import WindowHtmlPatcher

from lab import LabBuilder, LabError, platform_at, platform_for

VERSION = "8.3.4191.44"
PAYLOAD_VERSION = "0.16.0"

SETTINGS_FILES = (
    "settings/settings.html",
    "settings/main.js",
    "core/SettingsPage.js",
    "styles/settings-page.css",
    "config.json",
    "settings/icons/swell.png",
)


def copy_with_links(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(source, target, symlinks=True)


def files_outside_the_payload(lab_dir: Path, payload_dir: Path) -> dict:
    return {
        path.relative_to(lab_dir).as_posix(): path.read_bytes()
        for path in sorted(lab_dir.rglob("*"))
        if path.is_file() and not path.is_relative_to(payload_dir)
    }


def make_settings_dist(root: Path) -> Path:
    dist = root / "dist"
    (dist / "settings" / "icons").mkdir(parents=True)
    (dist / "core").mkdir()
    (dist / "styles").mkdir()
    (dist / "settings" / "settings.html").write_text(
        '<link rel="stylesheet" href="../styles/settings-page.css">\n<script type="module" src="./main.js"></script>\n'
    )
    (dist / "settings" / "main.js").write_text("import '../core/SettingsPage.js';\n")
    (dist / "core" / "SettingsPage.js").write_text("export class SettingsPage {}\n")
    (dist / "styles" / "settings-page.css").write_text(":root { color: #ffffff; }\n")
    (dist / "config.json").write_text('{"modules": {}}\n')
    (dist / "settings" / "icons" / "swell.png").write_bytes(b"\x89PNG\r\n\x1a\n")
    return dist


class LabBuilderTest(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory()
        self.root = Path(self._temp.name)
        self.real = self.root / "real"
        self.lab = self.root / "lab"
        self.real_resources = make_macos_vivaldi(self.real, VERSION)
        self.dist = make_payload_source(self.root)
        self.copies = []
        self.verified = []

    def tearDown(self):
        self._temp.cleanup()

    def patch_installed_vivaldi(self):
        window = self.real_resources / "window.html"
        window.write_text(WindowHtmlPatcher().apply(window.read_text()))
        (self.real_resources / "vivarcdi").mkdir()
        (self.real_resources / "vivarcdi" / "loader.js").write_text("export {};\n")

    def builder(self, verifier=None):
        def counting_copy(source, target):
            self.copies.append(source)
            copy_with_links(source, target)

        return LabBuilder(
            MacOSPlatform(root=self.real),
            platform_at(MacOSPlatform),
            self.lab,
            counting_copy,
            verifier or self.verified.append,
        )

    def prepared(self):
        builder = self.builder()
        return builder, builder.prepare("stable", self.real)

    def deploy(self, builder, build, dist=None):
        return builder.deploy(
            Path(build["labDir"]), "stable", build["vivaldiVersion"], dist or self.dist, PAYLOAD_VERSION
        )

    def installed_build_info(self):
        installation = VivaldiInstallation(
            channel="stable", version=VERSION, resources_dir=make_debian_vivaldi(self.root / "reference")
        )
        PayloadDeployer(self.dist, PAYLOAD_VERSION).deploy(installation)
        return json.loads((installation.payload_dir / "build.json").read_text())

    def test_lab_copy_stays_as_vivaldi_shipped_it(self):
        self.patch_installed_vivaldi()
        installed = (self.real_resources / "window.html").read_text()

        result = self.builder().prepare("stable", self.real)

        lab_resources = Path(result["resourcesDir"])
        self.assertEqual((lab_resources / "window.html").read_text(), WINDOW_HTML)
        self.assertFalse((lab_resources / "vivarcdi").exists())
        self.assertEqual((self.real_resources / "window.html").read_text(), installed)
        self.assertTrue((self.real_resources / "vivarcdi" / "loader.js").is_file())
        self.assertTrue(lab_resources.is_relative_to(self.lab))

    def test_verifies_the_signature_of_the_copy(self):
        self.builder().prepare("stable", self.real)

        self.assertEqual(self.verified, [self.lab / f"stable-{VERSION}" / "Applications/Vivaldi.app"])

    def test_refuses_a_copy_whose_signature_fails(self):
        def failing(copy):
            raise LabError(f"The lab copy {copy} fails its code signature")

        with self.assertRaises(LabError):
            self.builder(failing).prepare("stable", self.real)

    def test_reports_the_executable_and_version_of_the_copy(self):
        result = self.builder().prepare("stable", self.real)

        self.assertEqual(result["vivaldiVersion"], VERSION)
        self.assertEqual(
            result["executable"],
            str(self.lab / f"stable-{VERSION}" / "Applications/Vivaldi.app/Contents/MacOS/Vivaldi"),
        )

    def test_copies_a_version_once(self):
        builder = self.builder()
        builder.prepare("stable", self.real)
        builder.prepare("stable", self.real)

        self.assertEqual(len(self.copies), 1)

    def test_lab_uses_the_given_version_for_an_unpacked_build(self):
        unpacked = self.root / "unpacked"
        make_debian_vivaldi(unpacked, "opt/vivaldi-snapshot")
        no_dpkg_record = FakeRunner({"dpkg-query": CommandResult(1, "", "not installed")})
        builder = LabBuilder(
            DebianPlatform(root=unpacked, runner=no_dpkg_record, home=self.root),
            lambda root: DebianPlatform(root=root, runner=no_dpkg_record, home=self.root),
            self.lab,
            copy_with_links,
            self.verified.append,
        )

        result = builder.prepare("snapshot", unpacked, "8.4.4226.3")

        self.assertEqual(result["vivaldiVersion"], "8.4.4226.3")
        self.assertEqual(result["labDir"], str(self.lab / "snapshot-8.4.4226.3"))
        self.assertEqual(result["executable"], str(self.lab / "snapshot-8.4.4226.3" / "opt/vivaldi-snapshot/vivaldi-snapshot"))

    def test_refuses_a_channel_that_is_not_installed(self):
        with self.assertRaises(LabError):
            self.builder().prepare("snapshot", self.real)

    def test_deploys_the_built_payload_under_the_vivarcdi_folder_of_the_lab_copy(self):
        builder, build = self.prepared()

        result = self.deploy(builder, build)

        deployed = Path(build["resourcesDir"]) / "vivarcdi"
        self.assertEqual(result, {"payloadDir": str(deployed)})
        self.assertEqual((deployed / "loader.js").read_bytes(), (self.dist / "loader.js").read_bytes())
        self.assertEqual(
            (deployed / "core" / "VivArcDi.js").read_bytes(), (self.dist / "core" / "VivArcDi.js").read_bytes()
        )
        self.assertEqual(json.loads((deployed / "build.json").read_text()), self.installed_build_info())

    def test_signs_nothing_again_after_the_deploy(self):
        builder, build = self.prepared()
        verified_by_prepare = list(self.verified)

        self.deploy(builder, build)

        self.assertEqual(len(verified_by_prepare), 1)
        self.assertEqual(self.verified, verified_by_prepare)

    def test_changes_no_other_file_of_the_lab_copy(self):
        builder, build = self.prepared()
        lab_dir = Path(build["labDir"])
        payload_dir = Path(build["resourcesDir"]) / "vivarcdi"
        before = files_outside_the_payload(lab_dir, payload_dir)

        self.deploy(builder, build)

        self.assertTrue(payload_dir.is_dir())
        self.assertEqual(files_outside_the_payload(lab_dir, payload_dir), before)
        self.assertEqual((Path(build["resourcesDir"]) / "window.html").read_text(), WINDOW_HTML)

    def test_deploys_only_inside_the_lab_copy(self):
        builder = self.builder()
        installed_window = (self.real_resources / "window.html").read_text()

        with self.assertRaises(LabError):
            builder.deploy(self.real, "stable", VERSION, self.dist, PAYLOAD_VERSION)

        self.assertFalse((self.real_resources / "vivarcdi").exists())
        self.assertEqual((self.real_resources / "window.html").read_text(), installed_window)

    def test_the_settings_page_loads_from_the_deployed_files(self):
        dist = make_settings_dist(self.root / "settings-payload")
        builder, build = self.prepared()

        builder.deploy(Path(build["labDir"]), "stable", build["vivaldiVersion"], dist, PAYLOAD_VERSION)

        deployed = Path(build["resourcesDir"]) / "vivarcdi"
        for relative in SETTINGS_FILES:
            self.assertEqual((deployed / relative).read_bytes(), (dist / relative).read_bytes(), relative)


class WindowsLabBuilderTest(unittest.TestCase):
    OLD_VERSION = "8.3.4191.64"

    def setUp(self):
        self._temp = tempfile.TemporaryDirectory()
        self.root = Path(self._temp.name)
        self.real = self.root / "real"
        self.lab = self.root / "lab"
        self.application = self.real / "Vivaldi" / "Application"
        make_windows_vivaldi(self.real, VERSION)
        (self.application / "update_notifier.exe").write_bytes(b"MZ")
        (self.application / "vivaldi.exe").write_bytes(b"MZ")
        self.copies = []

    def tearDown(self):
        self._temp.cleanup()

    def builder(self, running=VERSION):
        def counting_copy(source, target):
            self.copies.append(source)
            copy_with_links(source, target)

        return LabBuilder(
            platform_for(WindowsPlatform, self.real),
            platform_at(WindowsPlatform),
            self.lab,
            counting_copy,
            lambda copy: None,
            lambda executable: running,
        )

    def lab_application(self, version=VERSION):
        return self.lab / f"stable-{version}" / "Vivaldi" / "Application"

    def test_windows_lab_copy_holds_no_updater(self):
        result = self.builder().prepare("stable", self.real)

        self.assertFalse((self.lab_application() / "update_notifier.exe").exists())
        self.assertTrue((self.lab_application() / "vivaldi.exe").is_file())
        self.assertTrue((self.application / "update_notifier.exe").is_file())
        self.assertEqual(result["notes"], [])

    def test_prepare_removes_a_staged_update_from_the_windows_copy(self):
        make_windows_vivaldi(self.real, "8.3.4191.99")
        (self.application / "new_vivaldi.exe").write_bytes(b"MZ")

        result = self.builder().prepare("stable", self.real)

        self.assertFalse((self.lab_application() / "new_vivaldi.exe").exists())
        self.assertFalse((self.lab_application() / "8.3.4191.99").exists())
        self.assertTrue((self.lab_application() / VERSION).is_dir())
        self.assertTrue((self.application / "new_vivaldi.exe").is_file())
        self.assertEqual(len(result["notes"]), 1)
        self.assertIn("removed a staged update from the lab copy", result["notes"][0])
        self.assertIn("new_vivaldi.exe", result["notes"][0])
        self.assertIn("8.3.4191.99", result["notes"][0])
        self.assertEqual(result["vivaldiVersion"], VERSION)

    def test_prepare_refuses_a_copy_that_runs_another_version(self):
        with self.assertRaises(LabError) as raised:
            self.builder(self.OLD_VERSION).prepare("stable", self.real)

        self.assertIn(self.OLD_VERSION, str(raised.exception))
        self.assertIn(VERSION, str(raised.exception))
        self.assertEqual(self.copies, [])

    def test_windows_copy_takes_the_version_its_executable_runs(self):
        result = self.builder().prepare("stable", self.real, self.OLD_VERSION)

        self.assertEqual(result["vivaldiVersion"], VERSION)
        self.assertEqual(result["labDir"], str(self.lab / f"stable-{VERSION}"))
        self.assertEqual(
            result["notes"],
            [f"the lab plan named {self.OLD_VERSION}; the copy runs {VERSION} as the package manager installed it"],
        )


if __name__ == "__main__":
    unittest.main()
