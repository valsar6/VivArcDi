import hashlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "packaging" / "homebrew"))

from cask import PLACEHOLDER_SHA256, CaskRenderer, ChecksumReader
from cask import main as cask_main
from vivarcdi.hooks import LaunchAgentHook

VERSION = "9.8.7"
DMG_BYTES = b"not really a disk image"


class CaskCase(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        self.dmg = self.root / f"VivArcDi-{VERSION}.dmg"
        self.dmg.write_bytes(DMG_BYTES)
        self.checksum = ChecksumReader().read(self.dmg)
        self.cask = CaskRenderer().render(VERSION, self.checksum)


class CaskTest(CaskCase):
    def _block(self, start, end):
        return self.cask.split(start, 1)[1].split(end, 1)[0]

    def _zap_block(self):
        return self._block("zap ", "\n\n")

    def _installer_block(self):
        return self._block("installer script: {", "\n  }")

    def _preflight_steps_block(self):
        return self._block("preflight_steps do", "\n  end")

    def _postflight_steps_block(self):
        return self._block("postflight_steps do", "\n  end")

    def _caveats_block(self):
        return self._block("caveats <<~EOS", "\n  EOS")

    def test_cask_points_to_the_release_dmg_with_its_checksum(self):
        with self.subTest("checksum is the one of the file"):
            self.assertEqual(self.checksum, hashlib.sha256(DMG_BYTES).hexdigest())
        with self.subTest("version and checksum are in the cask"):
            self.assertIn(f'version "{VERSION}"', self.cask)
            self.assertIn(f'sha256 "{self.checksum}"', self.cask)
        with self.subTest("url is the dmg of the release tag"):
            self.assertIn(
                'url "https://github.com/valsar6/VivArcDi/releases/download/v#{version}/VivArcDi-#{version}.dmg"', self.cask
            )
        with self.subTest("the app is installed"):
            self.assertIn('app "VivArcDi.app"', self.cask)
        with self.subTest("no placeholder is left"):
            self.assertNotIn("@", self.cask)

    def test_cask_keeps_the_agent_across_upgrades(self):
        label = LaunchAgentHook.LABEL
        zap = self._zap_block()
        outside_zap = self.cask.replace(zap, "")
        with self.subTest("nothing outside zap removes the agent"):
            self.assertNotIn("launchctl:", outside_zap)
            self.assertNotIn("delete:", outside_zap)
        with self.subTest("zap carries the label and the plist"):
            self.assertIn(f'launchctl: "{label}"', zap)
            self.assertIn(f'"~/Library/LaunchAgents/{label}.plist"', zap)

    def test_cask_zap_removes_agent_and_keeps_backups(self):
        label = LaunchAgentHook.LABEL
        zap = self._zap_block()
        with self.subTest("the agent is unloaded and deleted by zap"):
            self.assertIn(f'launchctl: "{label}"', zap)
            self.assertIn(f'"~/Library/LaunchAgents/{label}.plist"', zap)
        with self.subTest("zap trashes the logs and the marker"):
            self.assertIn("VivArcDi/logs", zap)
            self.assertIn("VivArcDi/managed-by", zap)
        with self.subTest("zap never trashes the whole support folder or the backups"):
            entries = [line.strip().strip(",").strip('"') for line in zap.splitlines() if line.strip()]
            self.assertNotIn("~/Library/Application Support/VivArcDi", entries)
            self.assertNotIn("backup", zap.lower())
        with self.subTest("uninstall has no agent removal"):
            stanzas = [line for line in self.cask.splitlines() if line.lstrip().startswith("uninstall")]
            self.assertEqual(stanzas, [])

    def test_cask_preflight_clears_the_staged_quarantine(self):
        preflight = self._preflight_steps_block()
        with self.subTest("the system xattr removes the attribute from the staged app"):
            self.assertIn('run "/usr/bin/xattr"', preflight)
            self.assertIn('"-dr"', preflight)
            self.assertIn('"com.apple.quarantine"', preflight)
            self.assertIn('"{{staged_path}}/VivArcDi.app"', preflight)
            self.assertIn("must_succeed: false", preflight)
        with self.subTest("the preflight clears the same staged bundle the installer runs"):
            self.assertIn('"#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi"', self._installer_block())

    def test_cask_postflight_clears_the_quarantine(self):
        postflight = self._postflight_steps_block()
        with self.subTest("the system xattr removes the attribute from the installed app"):
            self.assertIn('run "/usr/bin/xattr"', postflight)
            self.assertIn('"-dr"', postflight)
            self.assertIn('"com.apple.quarantine"', postflight)
            self.assertIn('"{{appdir}}/VivArcDi.app"', postflight)
        with self.subTest("the postflight runs after the app is in place"):
            self.assertGreater(self.cask.index("postflight_steps do"), self.cask.index("app \"VivArcDi.app\""))

    def test_cask_installer_applies_the_update_when_installed(self):
        installer = self._installer_block()
        with self.subTest("the new bundle runs the installer before it is moved into place"):
            self.assertIn('"#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi"', installer)
            self.assertNotIn("#{appdir}/VivArcDi.app/Contents", installer)
        with self.subTest("the arguments complete an existing installation without a theme question"):
            for argument in ("install", "--if-installed", "--no-theme", "--quiet"):
                self.assertIn(f'"{argument}"', installer)

    def test_cask_steps_cannot_fail_the_upgrade(self):
        with self.subTest("all three steps run as non-fatal commands"):
            self.assertEqual(self.cask.count("must_succeed: false"), 3)
            self.assertNotIn("must_succeed: true", self.cask)
            self.assertIn("installer script:", self.cask)
            self.assertIn("preflight_steps do", self.cask)
            self.assertIn("postflight_steps do", self.cask)
        with self.subTest("nothing else can stop the upgrade"):
            self.assertNotIn("system_command", self.cask)
            self.assertNotIn("abort", self.cask)
            self.assertNotIn("raise", self.cask)

    def test_cask_caveats_explain_the_automatic_update(self):
        flattened = " ".join(self._caveats_block().split())
        self.assertIn("brew upgrade applies the new VivArcDi by itself", flattened)
        self.assertIn("without opening the app", flattened)
        self.assertIn("App Management", flattened)
        self.assertIn("after each update", flattened)
        self.assertIn("click Uninstall in the VivArcDi app", flattened)
        self.assertIn("Before you run brew uninstall", flattened)
        self.assertIn("brew uninstall removes only the app", flattened)
        self.assertIn("--zap", flattened)
        self.assertNotIn("Open Anyway", flattened)

    def test_publication_is_idempotent(self):
        target = self.root / "Casks" / "vivarcdi.rb"
        arguments = ["--version", VERSION, "--dmg", str(self.dmg), "--out", str(target)]
        self.assertEqual(cask_main(arguments), 0)
        first = target.read_bytes()
        self.assertEqual(cask_main(arguments), 0)
        self.assertEqual(target.read_bytes(), first)

    @unittest.skipUnless(shutil.which("ruby"), "ruby is not installed")
    def test_rendered_cask_is_valid_ruby(self):
        path = self.root / "vivarcdi.rb"
        path.write_text(CaskRenderer().render(VERSION, PLACEHOLDER_SHA256))
        result = subprocess.run(["ruby", "-c", str(path)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
