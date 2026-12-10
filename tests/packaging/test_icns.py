import struct
import sys
import unittest
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[2] / "packaging" / "assets"
MARK = Path(__file__).resolve().parents[2] / "docs" / "assets" / "vivarcdi-icon.png"
MARK_TOLERANCE = 4.0
ICON_SIZE = 256
sys.path.insert(0, str(ASSETS))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_icns import IcnsWriter
from png_image import PngImage


class IcnsTest(unittest.TestCase):
    def test_the_committed_icon_is_the_png_in_an_icns_container(self):
        png = (ASSETS / "icon.png").read_bytes()
        icns = (ASSETS / "icon.icns").read_bytes()
        self.assertEqual(icns, IcnsWriter().convert(png))

    def test_the_container_declares_its_sizes(self):
        icns = (ASSETS / "icon.icns").read_bytes()
        png = (ASSETS / "icon.png").read_bytes()
        self.assertEqual(icns[:4], b"icns")
        self.assertEqual(struct.unpack(">I", icns[4:8])[0], len(icns))
        self.assertEqual(icns[8:12], b"ic08")
        self.assertEqual(struct.unpack(">I", icns[12:16])[0], len(png) + 8)
        self.assertEqual(icns[16:], png)

    def test_the_source_icon_is_256_pixels_square(self):
        png = (ASSETS / "icon.png").read_bytes()
        self.assertEqual(struct.unpack(">II", png[16:24]), (256, 256))

    def test_something_that_is_not_a_png_is_refused(self):
        with self.assertRaises(ValueError):
            IcnsWriter().convert(b"GIF89a")

    def test_the_packaged_icon_is_the_vivarcdi_mark(self):
        icon_path = ASSETS / "icon.png"
        icon = PngImage.decode(icon_path.read_bytes())
        self.assertEqual((icon.width, icon.height), (ICON_SIZE, ICON_SIZE))
        difference = self._reduced_mark().difference(icon)
        self.assertLessEqual(
            difference, MARK_TOLERANCE, f"{icon_path} differs from {MARK} reduced to {ICON_SIZE} by {difference:.2f}"
        )

    def test_an_icon_that_is_not_the_mark_is_reported(self):
        purple = PngImage(ICON_SIZE, ICON_SIZE, bytes([128, 64, 192, 255]) * (ICON_SIZE * ICON_SIZE))
        self.assertGreater(self._reduced_mark().difference(purple), MARK_TOLERANCE)

    def _reduced_mark(self) -> PngImage:
        return PngImage.decode(MARK.read_bytes()).reduced(ICON_SIZE)


if __name__ == "__main__":
    unittest.main()
