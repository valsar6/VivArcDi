import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from support import WINDOW_HTML, FakeRunner, make_debian_vivaldi, make_macos_vivaldi
from vivarcdi.cli import build_context
from vivarcdi.commands import InstallCommand
from vivarcdi.errors import UnsupportedPlatformError
from vivarcdi.hooks import AptHook, LaunchAgentHook, RunKeyHook
from vivarcdi.permissions import WindowsAdvisor
from vivarcdi.platforms import DebianPlatform, MacOSPlatform, PlatformFactory, WindowsPlatform
from vivarcdi.reporter import Reporter
from vivarcdi.system import CommandResult


class DebianPlatformTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())

    def test_finds_stable_with_package_version(self):
        resources = make_debian_vivaldi(self.root)
        runner = FakeRunner({"dpkg-query": CommandResult(0, "8.1.3740.12-1", "")})
        found = DebianPlatform(self.root, runner).find_installations()
        self.assertEqual(len(found), 1)
        self.assertEqual(found[0].channel, "stable")
        self.assertEqual(found[0].version, "8.1.3740.12")
        self.assertEqual(found[0].resources_dir, resources)

    def test_unknown_version_when_dpkg_fails(self):
        make_debian_vivaldi(self.root, "opt/vivaldi-snapshot")
        runner = FakeRunner({"dpkg-query": CommandResult(1, "", "not installed")})
        found = DebianPlatform(self.root, runner).find_installations()
        self.assertEqual([(i.channel, i.version) for i in found], [("snapshot", "unknown")])

    def test_uses_an_apt_hook(self):
        self.assertIsInstance(DebianPlatform(self.root, FakeRunner()).update_hook(), AptHook)


class MacOSPlatformTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.home = self.root / "Users" / "tore"

    def test_finds_versioned_framework_and_skips_current(self):
        resources = make_macos_vivaldi(self.root)
        found = MacOSPlatform(self.root, self.home, FakeRunner()).find_installations()
        self.assertEqual(len(found), 1)
        self.assertEqual(found[0].version, "8.1.3740.12")
        self.assertEqual(found[0].resources_dir, resources)

    def test_data_dir_is_in_application_support(self):
        platform = MacOSPlatform(self.root, self.home, FakeRunner())
        self.assertEqual(platform.data_dir, self.home / "Library/Application Support/VivArcDi")

    def test_uses_a_launch_agent(self):
        make_macos_vivaldi(self.root)
        self.assertIsInstance(MacOSPlatform(self.root, self.home, FakeRunner()).update_hook(), LaunchAgentHook)


class PlatformFactoryTest(unittest.TestCase):
    def setUp(self):
        self.os_release = Path(tempfile.mkdtemp()) / "os-release"

    def test_darwin_is_macos(self):
        self.assertIsInstance(PlatformFactory("Darwin", self.os_release).create(), MacOSPlatform)

    def test_debian_trixie_is_debian(self):
        self.os_release.write_text('ID=debian\nVERSION_CODENAME=trixie\n')
        self.assertIsInstance(PlatformFactory("Linux", self.os_release).create(), DebianPlatform)

    def test_ubuntu_counts_as_debian_based(self):
        self.os_release.write_text('ID=ubuntu\nID_LIKE=debian\n')
        self.assertIsInstance(PlatformFactory("Linux", self.os_release).create(), DebianPlatform)

    def test_fedora_is_unsupported(self):
        self.os_release.write_text('ID=fedora\n')
        with self.assertRaises(UnsupportedPlatformError):
            PlatformFactory("Linux", self.os_release).create()

    def test_freebsd_is_unsupported_and_the_message_names_windows(self):
        with self.assertRaisesRegex(UnsupportedPlatformError, "Windows"):
            PlatformFactory("FreeBSD", self.os_release).create()

    def test_factory_returns_windows_platform_on_windows(self):
        self.assertIsInstance(PlatformFactory("Windows", self.os_release).create(), WindowsPlatform)


class WindowsPlatformTest(unittest.TestCase):
    def setUp(self):
        self.home = Path(tempfile.mkdtemp())
        self.environ = {"LOCALAPPDATA": str(self.home / "Local")}

    def platform(self, environ=None):
        return WindowsPlatform(self.environ if environ is None else environ, self.home)

    def test_windows_platform_never_requires_root(self):
        platform = self.platform()
        self.assertFalse(platform.requires_root)
        self.assertTrue(platform.allows_root)

    def test_windows_platform_builds_without_unix_modules(self):
        modules = mock.patch.dict(sys.modules, {"pwd": None, "grp": None})
        modules.start()
        self.addCleanup(modules.stop)
        for attribute in ("getuid", "geteuid"):
            if hasattr(os, attribute):
                self.addCleanup(setattr, os, attribute, getattr(os, attribute))
                delattr(os, attribute)
        platform = PlatformFactory("Windows").create()
        self.assertIsInstance(platform, WindowsPlatform)
        self.assertEqual(platform.invoking_user_home(), Path.home())

    def test_data_dir_and_profile_root_follow_local_app_data(self):
        platform = self.platform()
        self.assertEqual(platform.data_dir, self.home / "Local" / "VivArcDi")
        self.assertEqual(platform.profile_roots(), [("stable", self.home / "Local" / "Vivaldi" / "User Data")])

    def test_local_app_data_falls_back_to_the_home_folder(self):
        self.assertEqual(self.platform({}).data_dir, self.home / "AppData" / "Local" / "VivArcDi")

    def test_ctrl_modifier_and_vivaldi_exe_process(self):
        platform = self.platform()
        self.assertEqual(platform.modifier, "ctrl")
        self.assertEqual(platform.process_names(), ["vivaldi.exe"])
        self.assertEqual(platform.invoking_user_home(), self.home)

    def test_process_check_succeeds_only_when_tasklist_lists_the_process(self):
        command = self.platform().process_check_command("vivaldi.exe")
        self.assertEqual(
            command,
            ["cmd", "/c", "tasklist", "/FI", "IMAGENAME eq vivaldi.exe", "/NH", "|", "find", "/I", "vivaldi.exe"],
        )

    def test_permission_advisor_explains_program_files_needs_elevation(self):
        advisor = self.platform().permission_advisor()
        self.assertIsInstance(advisor, WindowsAdvisor)
        message = advisor.explain(Path("C:/Program Files/Vivaldi/Application/window.html"))
        self.assertIn("%PROGRAMFILES%", message)
        self.assertIn("elevation", message)

    def test_hands_nothing_off_and_finds_nothing_before_t3(self):
        platform = self.platform()
        self.assertFalse(platform.reapply_handoff(["reapply"]).available)
        self.assertEqual(platform.find_installations(), [])


if __name__ == "__main__":
    unittest.main()


def make_windows_vivaldi(base: Path, version: str = "8.1.3740.12", folder: str = "Vivaldi") -> Path:
    resources = base / folder / "Application" / version / "resources" / "vivaldi"
    resources.mkdir(parents=True)
    (resources / "window.html").write_bytes(WINDOW_HTML.replace("\n", "\r\n").encode())
    return resources


class WindowsDetectionTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.local = self.root / "Users" / "tore" / "AppData" / "Local"
        self.program_files = self.root / "Program Files"
        self.environ = {"LOCALAPPDATA": str(self.local), "PROGRAMFILES": str(self.program_files)}
        self.platform = WindowsPlatform(self.environ, self.root / "Users" / "tore")

    def test_windows_finds_per_user_vivaldi(self):
        stable = make_windows_vivaldi(self.local, "8.1.3740.12")
        newer = make_windows_vivaldi(self.local, "8.1.3740.100")
        snapshot = make_windows_vivaldi(self.local, "9.0.3800.1", "Vivaldi Snapshot")
        (self.local / "Vivaldi" / "Application" / "vivaldi.exe").write_text("")
        (self.local / "Vivaldi" / "Application" / "notes").mkdir()
        found = self.platform.find_installations()
        self.assertEqual(
            [(item.channel, item.version, item.resources_dir) for item in found],
            [("stable", "8.1.3740.12", stable), ("stable", "8.1.3740.100", newer), ("snapshot", "9.0.3800.1", snapshot)],
        )

    def test_windows_ignores_version_folders_without_window_html(self):
        (self.local / "Vivaldi" / "Application" / "8.1.3740.12" / "resources" / "vivaldi").mkdir(parents=True)
        self.assertEqual(self.platform.find_installations(), [])

    def test_windows_stops_when_vivaldi_is_missing_and_changes_nothing(self):
        context = build_context(self.platform, Reporter(out=io.StringIO(), err=io.StringIO()), repo_root=self.root)
        before = sorted(self.root.rglob("*"))
        output = io.StringIO()
        context.reporter = Reporter(out=output, err=output)
        self.assertEqual(InstallCommand().execute(context), 1)
        message = output.getvalue()
        self.assertIn("Vivaldi was not found", message)
        self.assertIn(str(self.local / "Vivaldi" / "Application"), message)
        self.assertIn(str(self.program_files / "Vivaldi" / "Application"), message)
        self.assertIn("https://vivaldi.com/download/", message)
        self.assertEqual(sorted(self.root.rglob("*")), before)

    def test_windows_system_wide_vivaldi_is_reported_without_elevation(self):
        make_windows_vivaldi(self.program_files)
        self.assertEqual(self.platform.find_installations(), [])
        message = self.platform.missing_installation_message()
        self.assertIn(str(self.program_files / "Vivaldi" / "Application"), message)
        self.assertIn("administrator", message)
        self.assertNotIn("was not found", message)

    def test_windows_without_program_files_names_only_the_per_user_place(self):
        message = WindowsPlatform({"LOCALAPPDATA": str(self.local)}, self.root).missing_installation_message()
        self.assertIn("Vivaldi was not found", message)
        self.assertNotIn("Program Files", message)

    def test_windows_update_hook_is_the_run_key(self):
        self.assertIsInstance(self.platform.update_hook(), RunKeyHook)

    def test_other_platforms_keep_their_missing_vivaldi_message(self):
        self.assertEqual(DebianPlatform(self.root).missing_installation_message(), "No Vivaldi installation found on Debian")
