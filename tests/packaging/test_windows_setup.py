import re
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

REPO_ROOT = Path(__file__).resolve().parents[2]
PACKAGING = REPO_ROOT / "packaging" / "windows"
sys.path.insert(0, str(PACKAGING))

import build_setup
from build_setup import ENGINE_EXE, ISS_FILE, SetupBuildError, SetupCompiler, read_version

VERSION = "9.8.7"


def setup_script() -> str:
    return ISS_FILE.read_text(encoding="utf-8")


def section(script: str, name: str) -> str:
    match = re.search(rf"^\[{name}\]\s*$(.*?)(?=^\[|\Z)", script, re.MULTILINE | re.DOTALL)
    return match.group(1) if match else ""


def directive(script: str, name: str) -> str:
    match = re.search(rf"^{name}=(.*)$", script, re.MULTILINE)
    return match.group(1).strip() if match else ""


class SetupScriptTest(unittest.TestCase):
    def test_setup_script_requires_no_elevation(self):
        script = setup_script()
        self.assertEqual(directive(script, "PrivilegesRequired"), "lowest")
        self.assertNotIn("admin", script.lower())
        self.assertEqual(directive(script, "DefaultDirName"), r"{localappdata}\Programs\VivArcDi")
        self.assertEqual(directive(script, "Uninstallable"), "yes")

    def test_setup_script_runs_the_engine_at_install_and_uninstall(self):
        script = setup_script()
        run = section(script, "Run")
        uninstall = section(script, "UninstallRun")
        with self.subTest("install"):
            self.assertIn(r"{app}\{#MyAppExeName}", run)
            self.assertIn("install", run)
            self.assertIn("runhidden", run)
            self.assertIn("waituntilterminated", run)
        with self.subTest("uninstall"):
            self.assertIn(r"{app}\{#MyAppExeName}", uninstall)
            self.assertIn("uninstall", uninstall)
            self.assertIn("runhidden", uninstall)
        with self.subTest("exit code"):
            self.assertIn("GetCustomSetupExitCode", section(script, "Code"))

    def test_setup_script_names_the_version_placeholder_and_the_output_name(self):
        script = setup_script()
        self.assertIn("#define MyAppVersion", script)
        self.assertEqual(directive(script, "AppVersion"), "{#MyAppVersion}")
        self.assertEqual(directive(script, "OutputBaseFilename"), "VivArcDi-{#MyAppVersion}-setup")

    def test_setup_script_installs_a_silent_engine_build(self):
        script = setup_script()
        self.assertIn("runhidden", section(script, "Run"))
        self.assertIn(ENGINE_EXE, script)

    def test_setup_script_removes_the_install_folder_at_uninstall(self):
        delete = section(setup_script(), "UninstallDelete")
        self.assertIn("filesandordirs", delete)
        self.assertIn(r"{app}", delete)


class PyInstallerSpecTest(unittest.TestCase):
    def test_pyinstaller_spec_freezes_the_engine_with_the_payload(self):
        spec = (PACKAGING / "VivArcDi.spec").read_text(encoding="utf-8")
        self.assertIn('ENGINE_NAME = "vivarcdi-setup-engine"', spec)
        self.assertIn("name=ENGINE_NAME", spec)
        self.assertIn('name=f"{ENGINE_NAME}-{VERSION}"', spec)
        self.assertIn('collect_submodules("vivarcdi")', spec)
        self.assertIn("app_main.py", spec)
        self.assertIn('(str(ROOT / "dist"), "dist")', spec)
        for excluded in ("unittest", "setuptools", "pip"):
            with self.subTest(excluded):
                self.assertIn(f'"{excluded}"', spec)


class SetupCompilerTest(unittest.TestCase):
    def test_missing_iscc_is_reported(self):
        compiler = SetupCompiler(iscc=None, which=lambda name: None)
        with self.assertRaises(SetupBuildError) as raised:
            compiler.iscc_path()
        self.assertIn("ISCC", str(raised.exception))
        self.assertIn("Inno Setup 6", str(raised.exception))

    def test_setup_compiler_passes_the_version_and_the_engine_to_iscc(self):
        engine_folder = Path("engine") / f"vivarcdi-setup-engine-{VERSION}"
        command = SetupCompiler().command(Path("ISCC.exe"), engine_folder, VERSION, Path("out"))
        self.assertEqual(command[0], "ISCC.exe")
        self.assertIn(f"/DMyAppVersion={VERSION}", command)
        self.assertIn(f"/DEngineFolder={engine_folder}", command)
        self.assertIn("/Oout", command)
        self.assertEqual(command[-1], str(ISS_FILE))

    def test_setup_version_comes_from_package_json(self):
        self.assertRegex(read_version(REPO_ROOT), r"^\d+\.\d+\.\d+$")


class BuildMainTest(unittest.TestCase):
    def test_a_relative_out_folder_reaches_iscc_as_an_absolute_path(self):
        with patch.object(build_setup, "EngineBuilder") as builder, patch.object(
            build_setup, "SetupCompiler"
        ) as compiler:
            compiler.return_value.build.return_value = Path("setup.exe")
            builder.return_value.build.return_value = Path("engine")
            code = build_setup.main(["--out", "build/windows", "--iscc", "ISCC.exe"])
        self.assertEqual(code, 0)
        self.assertTrue(builder.call_args[0][0].is_absolute())
        self.assertTrue(compiler.call_args.kwargs["iscc"].is_absolute())
        self.assertTrue(compiler.return_value.build.call_args[0][2].is_absolute())


if __name__ == "__main__":
    unittest.main()
