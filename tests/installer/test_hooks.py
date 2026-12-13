import plistlib
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from support import FakeRunner
from vivarcdi.errors import HookRegistrationError
from vivarcdi.hooks import AptHook, LaunchAgentHook, PackageTriggerHook, RunKeyHook
from vivarcdi.system import CommandResult, CommandRunner

COMMAND = ["/usr/bin/python3", "/usr/local/share/vivarcdi/installer", "reapply", "--quiet"]
OTHER_COMMAND = ["/usr/bin/python3", "/opt/old/vivarcdi/installer", "reapply", "--quiet"]


class AptHookTest(unittest.TestCase):
    def setUp(self):
        self.path = Path(tempfile.mkdtemp()) / "apt.conf.d" / "99vivarcdi"
        self.hook = AptHook(self.path)

    def test_install_writes_a_post_invoke_rule(self):
        self.hook.install(COMMAND)
        content = self.path.read_text()
        self.assertTrue(content.startswith("DPkg::Post-Invoke {"))
        self.assertIn("/usr/local/share/vivarcdi/installer reapply --quiet || true", content)
        self.assertTrue(self.hook.is_installed())

    def test_remove_deletes_the_rule(self):
        self.hook.install(COMMAND)
        self.hook.remove()
        self.assertFalse(self.hook.is_installed())
        self.hook.remove()


class PackageTriggerHookTest(unittest.TestCase):
    def test_package_trigger_hook_is_loaded_without_launchctl(self):
        hook = PackageTriggerHook()
        self.assertTrue(hook.is_installed())
        self.assertTrue(hook.is_loaded())


class LaunchAgentHookTest(unittest.TestCase):
    def setUp(self):
        self.agents = Path(tempfile.mkdtemp())
        self.runner = FakeRunner({"launchctl print": CommandResult(1, "", "Could not find service")})
        self.watch = Path("/Applications/Vivaldi.app/Contents/Frameworks/Vivaldi Framework.framework/Versions")
        self.hook = LaunchAgentHook(self.agents, [self.watch], self.runner, uid_provider=lambda: 501)

    @property
    def plist_path(self):
        return self.agents / f"{LaunchAgentHook.LABEL}.plist"

    def registered_command(self):
        return plistlib.loads(self.plist_path.read_bytes())["ProgramArguments"]

    def test_install_writes_plist_and_bootstraps(self):
        self.hook.install(COMMAND)
        agent = plistlib.loads(self.plist_path.read_bytes())
        self.assertEqual(agent["ProgramArguments"], COMMAND)
        self.assertEqual(agent["WatchPaths"], [str(self.watch)])
        self.assertEqual(self.runner.calls[-1], ["launchctl", "bootstrap", "gui/501", str(self.plist_path)])

    def test_install_raises_when_launchctl_does_not_load_the_agent(self):
        self.runner.responses["launchctl bootstrap"] = CommandResult(5, "", "Bootstrap failed: 5: Input/output error")
        with self.assertRaises(HookRegistrationError) as raised:
            self.hook.install(COMMAND)
        self.assertIn("5", str(raised.exception))
        self.assertIn("Bootstrap failed", str(raised.exception))
        self.assertTrue(self.plist_path.exists())

    def test_reinstall_unloads_the_previous_agent_first(self):
        self.hook.install(COMMAND)
        self.hook.install(COMMAND)
        verbs = [call[1] for call in self.runner.calls]
        self.assertEqual(verbs, ["print", "bootstrap", "bootout", "bootstrap"])

    def test_remove_unloads_and_deletes(self):
        self.hook.install(COMMAND)
        self.hook.remove()
        self.assertFalse(self.hook.is_installed())
        self.assertEqual(self.runner.calls[-1][1], "bootout")

    def test_remove_boots_out_a_loaded_agent_without_a_plist(self):
        self.runner.responses["launchctl print"] = CommandResult(0, "", "")
        self.hook.remove()
        self.assertFalse(self.plist_path.exists())
        self.assertIn(["launchctl", "bootout", "gui/501/io.github.valsar6.vivarcdi.reapply"], self.runner.calls)

    def test_refresh_registers_a_missing_agent(self):
        self.assertTrue(self.hook.refresh(COMMAND))
        self.assertEqual(self.registered_command(), COMMAND)
        self.assertIn(
            ["launchctl", "bootstrap", "gui/501", str(self.plist_path)],
            self.runner.calls,
        )

    def test_refresh_registers_an_agent_launchd_forgot(self):
        self.hook.install(COMMAND)
        self.runner.calls.clear()
        self.assertTrue(self.hook.refresh(COMMAND))
        self.assertIn("bootstrap", [call[1] for call in self.runner.calls])

    def test_refresh_registers_an_agent_that_runs_another_executable(self):
        self.runner.responses["launchctl print"] = CommandResult(0, "", "")
        self.hook.install(OTHER_COMMAND)
        self.runner.calls.clear()
        self.assertTrue(self.hook.refresh(COMMAND))
        self.assertEqual(self.registered_command(), COMMAND)
        self.assertIn(
            ["launchctl", "bootstrap", "gui/501", str(self.plist_path)],
            self.runner.calls,
        )

    def test_refresh_leaves_a_loaded_agent_alone(self):
        self.hook.install(COMMAND)
        self.runner.responses["launchctl print"] = CommandResult(0, "", "")
        self.runner.calls.clear()
        self.assertFalse(self.hook.refresh(COMMAND))
        self.assertEqual([call[1] for call in self.runner.calls], ["print"])

    def test_a_wedged_launchctl_times_out_and_is_not_loaded(self):
        timeout = LaunchAgentHook.LAUNCHCTL_TIMEOUT_SECONDS
        expired = subprocess.TimeoutExpired(["launchctl", "print"], timeout)
        with mock.patch("vivarcdi.system.subprocess.run", side_effect=expired):
            result = CommandRunner().run(["launchctl", "print", "gui/501/label"], timeout=timeout)
        self.assertEqual(result, CommandResult(124, "", f"timed out after {timeout} s"))
        self.runner.responses["launchctl print"] = CommandResult(124, "", "timed out")
        self.assertFalse(self.hook.is_loaded())


if __name__ == "__main__":
    unittest.main()


class FakeRunKeyRegistry:
    def __init__(self):
        self.values = {}
        self.writes = 0

    def read(self, name):
        return self.values.get(name)

    def write(self, name, data):
        self.writes += 1
        self.values[name] = data

    def delete(self, name):
        self.values.pop(name, None)


WINDOWS_COMMAND = [r"C:\Users\tore\AppData\Local\Programs\VivArcDi\VivArcDi.exe", "reapply", "--quiet"]
WINDOWS_OTHER_COMMAND = [r"C:\Old Folder\VivArcDi.exe", "reapply", "--quiet"]


class RunKeyHookTest(unittest.TestCase):
    def setUp(self):
        self.registry = FakeRunKeyRegistry()
        self.hook = RunKeyHook(self.registry)

    def test_install_writes_the_command_line_under_the_vivarcdi_value(self):
        self.hook.install(WINDOWS_COMMAND)
        self.assertEqual(self.registry.values, {"VivArcDi": subprocess.list2cmdline(WINDOWS_COMMAND)})
        self.assertTrue(self.hook.is_installed())

    def test_a_second_install_overwrites_and_never_duplicates(self):
        self.hook.install(WINDOWS_COMMAND)
        self.hook.install(WINDOWS_OTHER_COMMAND)
        self.assertEqual(list(self.registry.values), ["VivArcDi"])
        self.assertIn("Old Folder", self.registry.values["VivArcDi"])

    def test_remove_deletes_the_value_and_does_nothing_when_absent(self):
        self.hook.install(WINDOWS_COMMAND)
        self.hook.remove()
        self.assertFalse(self.hook.is_installed())
        self.hook.remove()
        self.assertEqual(self.registry.values, {})

    def test_is_installed_is_false_on_a_fresh_registry(self):
        self.assertFalse(self.hook.is_installed())
        self.assertFalse(self.hook.is_loaded())

    def test_refresh_leaves_the_same_command_alone(self):
        self.hook.install(WINDOWS_COMMAND)
        self.assertFalse(self.hook.refresh(WINDOWS_COMMAND))
        self.assertEqual(self.registry.writes, 1)

    def test_refresh_rewrites_a_different_or_missing_command(self):
        self.assertTrue(self.hook.refresh(WINDOWS_COMMAND))
        self.assertTrue(self.hook.refresh(WINDOWS_OTHER_COMMAND))
        self.assertEqual(self.registry.values["VivArcDi"], subprocess.list2cmdline(WINDOWS_OTHER_COMMAND))

    def test_describe_names_the_value_and_the_key(self):
        self.assertIn("VivArcDi", self.hook.describe())
        self.assertIn(r"CurrentVersion\Run", self.hook.describe())
