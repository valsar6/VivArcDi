import io
import shutil
import tempfile
import unittest
from pathlib import Path

from support import WINDOW_HTML, make_payload_source, make_windows_vivaldi
from test_hooks import FakeRunKeyRegistry
from vivarcdi.cli import build_context
from vivarcdi.commands import InstallCommand, UninstallCommand
from vivarcdi.hooks import RunKeyHook
from vivarcdi.platforms import WindowsPlatform
from vivarcdi.reporter import Reporter


def original_window_html() -> bytes:
    return WINDOW_HTML.replace("\n", "\r\n").encode()


class WindowsUninstallTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        self.repo = make_payload_source(self.root).parent
        self.home = self.root / "Users" / "tore"
        self.local = self.home / "AppData" / "Local"
        self.platform = WindowsPlatform({"LOCALAPPDATA": str(self.local)}, self.home)
        self.stable = make_windows_vivaldi(self.local, "8.1.3740.12")
        self.snapshot = make_windows_vivaldi(self.local, "9.0.3800.1", "Vivaldi Snapshot")
        self.registry = FakeRunKeyRegistry()
        self.output = io.StringIO()
        self.context = build_context(
            self.platform,
            Reporter(out=self.output, err=self.output),
            repo_root=self.repo,
        )
        self.context.hook = RunKeyHook(self.registry)

    def run_command(self, command):
        return command.execute(self.context)

    def test_uninstall_removes_the_payload_from_every_version_folder(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        self.assertTrue((self.stable / "vivarcdi").is_dir())
        self.assertTrue((self.snapshot / "vivarcdi").is_dir())
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertFalse((self.stable / "vivarcdi").exists())
        self.assertFalse((self.snapshot / "vivarcdi").exists())

    def test_uninstall_restores_window_html_from_the_backup(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        for resources, channel in ((self.stable, "stable"), (self.snapshot, "snapshot")):
            with self.subTest(backup=channel):
                version = resources.parents[1].name
                backup = self.platform.data_dir / "backups" / f"{channel}-{version}" / "window.html"
                self.assertEqual(backup.read_bytes(), original_window_html())
                self.assertNotEqual((resources / "window.html").read_bytes(), original_window_html())
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        for resources in (self.stable, self.snapshot):
            with self.subTest(restored=str(resources)):
                self.assertEqual((resources / "window.html").read_bytes(), original_window_html())

    def test_uninstall_removes_the_run_key_value(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        self.assertIn(RunKeyHook.VALUE_NAME, self.registry.values)
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertEqual(self.registry.values, {})

    def test_uninstall_removes_the_staged_copy_and_keeps_the_backups(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        self.assertTrue((self.platform.data_dir / "installer").is_dir())
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertFalse((self.platform.data_dir / "installer").exists())
        self.assertFalse((self.platform.data_dir / "dist").exists())
        self.assertEqual(
            (self.platform.data_dir / "backups" / "stable-8.1.3740.12" / "window.html").read_bytes(),
            original_window_html(),
        )
        self.assertIn(f"Backups of the original window.html stay in {self.platform.data_dir}", self.output.getvalue())

    def test_uninstall_twice_returns_zero_and_changes_nothing(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        before = self.snapshot_of_files()
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertEqual(self.snapshot_of_files(), before)

    def test_uninstall_without_vivaldi_returns_zero_and_cleans_the_hook_and_the_stage(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        shutil.rmtree(self.local / "Vivaldi")
        shutil.rmtree(self.local / "Vivaldi Snapshot")
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertEqual(self.registry.values, {})
        self.assertFalse((self.platform.data_dir / "installer").exists())
        self.assertTrue((self.platform.data_dir / "backups").is_dir())
        self.assertIn(f"Backups of the original window.html stay in {self.platform.data_dir}", self.output.getvalue())

    def test_uninstall_leaves_a_version_folder_it_never_patched_untouched(self):
        self.assertEqual(self.run_command(InstallCommand()), 0)
        never_patched = make_windows_vivaldi(self.local, "8.1.3740.50")
        without_window = self.local / "Vivaldi" / "Application" / "8.1.3740.60" / "resources" / "vivaldi"
        (without_window / "vivarcdi").mkdir(parents=True)
        self.assertEqual(self.run_command(UninstallCommand()), 0)
        self.assertEqual((never_patched / "window.html").read_bytes(), original_window_html())
        self.assertTrue((without_window / "vivarcdi").is_dir())

    def snapshot_of_files(self):
        return {
            path.relative_to(self.root).as_posix(): path.read_bytes()
            for path in self.root.rglob("*")
            if path.is_file()
        }


if __name__ == "__main__":
    unittest.main()
