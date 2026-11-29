import tempfile
import unittest
from pathlib import Path

from support import make_debian_vivaldi, make_payload_source
from vivarcdi.installation import VivaldiInstallation
from vivarcdi.payload import PayloadDeployer


class SettingsPageDeployTest(unittest.TestCase):
    def test_builds_and_installs_the_settings_page_file(self):
        root = Path(tempfile.mkdtemp())
        source = make_payload_source(root)
        (source / "settings").mkdir()
        (source / "settings" / "settings.html").write_text("<!doctype html>\n")
        installation = VivaldiInstallation(
            channel="stable", version="8.1.3740.12", resources_dir=make_debian_vivaldi(root)
        )
        PayloadDeployer(source, "0.10.0").deploy(installation)
        deployed = installation.payload_dir / "settings" / "settings.html"
        self.assertEqual(deployed.read_text(), "<!doctype html>\n")


if __name__ == "__main__":
    unittest.main()
