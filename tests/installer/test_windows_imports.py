import ast
import importlib
import os
import pkgutil
import sys
import unittest
from pathlib import Path
from unittest import mock

import support  # noqa: F401

DEFAULT_PACKAGE_DIR = Path(__file__).resolve().parents[2] / "installer" / "vivarcdi"
# The Windows lab job sets this flag to check the commit it checked out as `subject`; the check reads
# those sources and never executes them, and the path stays out of the job's commands.
PACKAGE_DIR = (
    Path.cwd() / "subject" / "installer" / "vivarcdi"
    if os.environ.get("VIVARCDI_CHECK_SUBJECT")
    else DEFAULT_PACKAGE_DIR
)
UNIX_ONLY_MODULES = {"pwd", "grp"}
UNIX_ONLY_OS_ATTRIBUTES = {"getuid", "geteuid"}


class ImportTimeUnixReferences(ast.NodeVisitor):
    def __init__(self):
        self.found = []

    def visit_FunctionDef(self, node):
        for decorator in node.decorator_list:
            self.visit(decorator)
        self.visit(node.args)
        if node.returns:
            self.visit(node.returns)

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_Lambda(self, node):
        self.visit(node.args)

    def visit_Import(self, node):
        for alias in node.names:
            if alias.name.split(".")[0] in UNIX_ONLY_MODULES:
                self.found.append((node.lineno, f"import {alias.name}"))

    def visit_ImportFrom(self, node):
        if (node.module or "").split(".")[0] in UNIX_ONLY_MODULES:
            self.found.append((node.lineno, f"from {node.module} import ..."))
        if node.module == "os":
            for alias in node.names:
                if alias.name in UNIX_ONLY_OS_ATTRIBUTES:
                    self.found.append((node.lineno, f"from os import {alias.name}"))

    def visit_Attribute(self, node):
        if isinstance(node.value, ast.Name) and node.value.id == "os" and node.attr in UNIX_ONLY_OS_ATTRIBUTES:
            self.found.append((node.lineno, f"os.{node.attr}"))
        self.generic_visit(node)


def import_time_references(source_file):
    visitor = ImportTimeUnixReferences()
    visitor.visit(ast.parse(source_file.read_text(), filename=str(source_file)))
    return visitor.found


def module_names():
    return sorted(
        f"vivarcdi.{module.name}" for module in pkgutil.walk_packages([str(PACKAGE_DIR)])
    )


class InstallerImportsOnWindowsTest(unittest.TestCase):
    def test_installer_imports_on_windows_without_unix_only_modules(self):
        offenders = []
        for source_file in sorted(PACKAGE_DIR.rglob("*.py")):
            for line, reference in import_time_references(source_file):
                offenders.append(f"{source_file.relative_to(PACKAGE_DIR)}:{line} {reference}")
        self.assertEqual(offenders, [])

    def test_the_check_sees_unix_only_references_outside_functions(self):
        source = (
            "import pwd\n"
            "from grp import getgrgid\n"
            "import os\n"
            "def inside():\n"
            "    import pwd\n"
            "    return os.getuid()\n"
            "class Holder:\n"
            "    uid = os.getuid\n"
            "    later = lambda self: os.getuid()\n"
            "    def method(self, uid=os.geteuid):\n"
            "        return os.geteuid()\n"
        )
        visitor = ImportTimeUnixReferences()
        visitor.visit(ast.parse(source))
        self.assertEqual(
            [reference for _, reference in visitor.found],
            ["import pwd", "from grp import ...", "os.getuid", "os.geteuid"],
        )

    def test_every_module_imports_when_pwd_grp_and_os_user_ids_are_missing(self):
        names = module_names()
        saved = {name: getattr(os, name) for name in UNIX_ONLY_OS_ATTRIBUTES if hasattr(os, name)}
        loaded = {
            name: module for name, module in sys.modules.items() if name == "vivarcdi" or name.startswith("vivarcdi.")
        }
        blocked = {name: None for name in UNIX_ONLY_MODULES}
        try:
            for name in saved:
                delattr(os, name)
            with mock.patch.dict(sys.modules, blocked):
                for name in loaded:
                    del sys.modules[name]
                importlib.import_module("vivarcdi")
                for name in names:
                    importlib.import_module(name)
        finally:
            for name, value in saved.items():
                setattr(os, name, value)
            for name in [n for n in sys.modules if n == "vivarcdi" or n.startswith("vivarcdi.")]:
                del sys.modules[name]
            sys.modules.update(loaded)


class MissingUserIdsTest(unittest.TestCase):
    def test_current_uid_raises_not_implemented_only_when_called(self):
        from vivarcdi.system import current_uid

        saved = os.getuid
        del os.getuid
        try:
            with self.assertRaises(NotImplementedError):
                current_uid()
        finally:
            os.getuid = saved
        self.assertEqual(current_uid(), os.getuid())
