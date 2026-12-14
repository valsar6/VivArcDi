from __future__ import annotations

import argparse
import hashlib
import re
import sys
from pathlib import Path

PACKAGE_IDENTIFIER = "valsar6.VivArcDi"
PACKAGE_NAME = "VivArcDi"
PUBLISHER = "VivArcDi contributors"
LICENSE = "MIT"
PACKAGE_URL = "https://github.com/valsar6/VivArcDi"
SHORT_DESCRIPTION = "Make Vivaldi behave like Arc"
LOCALE = "en-US"
MANIFEST_VERSION = "1.6.0"
ARCHITECTURE = "x64"
ASSET_NAME = "VivArcDi-{version}-setup.exe"
CHECKSUM_PATTERN = re.compile(r"[0-9A-Fa-f]{64}")
CHUNK_SIZE = 1024 * 1024
REPO_ROOT = Path(__file__).resolve().parents[3]


class ManifestError(Exception):
    """The winget manifest cannot be rendered, with a message that says what to fix."""


def sha256_of(path: Path) -> str:
    """The uppercase hexadecimal SHA-256 of the file at `path`."""
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(CHUNK_SIZE), b""):
            digest.update(chunk)
    return digest.hexdigest().upper()


class Checksum:
    """The SHA-256 of the setup EXE, validated as 64 hexadecimal characters."""

    def __init__(self, text: str):
        if not CHECKSUM_PATTERN.fullmatch(text):
            raise ManifestError(f"{text!r} is not a SHA-256: 64 hexadecimal characters expected")
        self._text = text.upper()

    @property
    def text(self) -> str:
        """The uppercase hexadecimal text the manifest carries."""
        return self._text

    @classmethod
    def of_file(cls, path: Path) -> Checksum:
        """Hash the file at `path`. Raises ManifestError when it does not exist."""
        if not path.is_file():
            raise ManifestError(f"{path} does not exist: point --exe at the release setup EXE")
        return cls(sha256_of(path))


class ReleaseAsset:
    """The setup EXE of one release: its version, download URL and checksum."""

    def __init__(self, version: str, url: str, checksum: Checksum):
        self.version = version
        self.url = url
        self.checksum = checksum


class ManifestRenderer:
    """Renders the three YAML files winget expects for one release."""

    def __init__(self, asset: ReleaseAsset):
        self._asset = asset

    def files(self) -> dict[str, str]:
        """The manifest text by file name."""
        return {
            f"{PACKAGE_IDENTIFIER}.yaml": self._version_manifest(),
            f"{PACKAGE_IDENTIFIER}.installer.yaml": self._installer_manifest(),
            f"{PACKAGE_IDENTIFIER}.locale.{LOCALE}.yaml": self._locale_manifest(),
        }

    def write(self, out_dir: Path) -> list[Path]:
        """Write the three manifests into `out_dir` and return their paths."""
        out_dir.mkdir(parents=True, exist_ok=True)
        paths = []
        for name, text in self.files().items():
            path = out_dir / name
            path.write_text(text, encoding="utf-8")
            paths.append(path)
        return paths

    def _version_manifest(self) -> str:
        return (
            f"PackageIdentifier: {PACKAGE_IDENTIFIER}\n"
            f"PackageVersion: {self._asset.version}\n"
            f"DefaultLocale: {LOCALE}\n"
            "ManifestType: version\n"
            f"ManifestVersion: {MANIFEST_VERSION}\n"
        )

    def _installer_manifest(self) -> str:
        return (
            f"PackageIdentifier: {PACKAGE_IDENTIFIER}\n"
            f"PackageVersion: {self._asset.version}\n"
            f"InstallerLocale: {LOCALE}\n"
            "InstallerType: inno\n"
            "Scope: user\n"
            "UpgradeBehavior: install\n"
            "Installers:\n"
            f"- Architecture: {ARCHITECTURE}\n"
            f"  InstallerUrl: {self._asset.url}\n"
            f"  InstallerSha256: {self._asset.checksum.text}\n"
            "ManifestType: installer\n"
            f"ManifestVersion: {MANIFEST_VERSION}\n"
        )

    def _locale_manifest(self) -> str:
        return (
            f"PackageIdentifier: {PACKAGE_IDENTIFIER}\n"
            f"PackageVersion: {self._asset.version}\n"
            f"PackageLocale: {LOCALE}\n"
            f"Publisher: {PUBLISHER}\n"
            f"PackageName: {PACKAGE_NAME}\n"
            f"License: {LICENSE}\n"
            f"ShortDescription: {SHORT_DESCRIPTION}\n"
            f"PackageUrl: {PACKAGE_URL}\n"
            "ManifestType: defaultLocale\n"
            f"ManifestVersion: {MANIFEST_VERSION}\n"
        )


def download_url(arguments: argparse.Namespace) -> str:
    """The installer URL: the given one, or the asset name appended to the release prefix."""
    if arguments.url is not None:
        return arguments.url
    if arguments.url_prefix is None:
        raise ManifestError("pass --url or --url-prefix")
    name = ASSET_NAME.format(version=arguments.version)
    return f"{arguments.url_prefix.rstrip('/')}/{name}"


def release_asset(arguments: argparse.Namespace) -> ReleaseAsset:
    """The asset the command line describes. Raises ManifestError when an input is missing or doubled."""
    if (arguments.exe is None) == (arguments.sha256 is None):
        raise ManifestError("pass exactly one of --exe and --sha256")
    if arguments.url is not None and arguments.url_prefix is not None:
        raise ManifestError("pass --url or --url-prefix, not both")
    checksum = Checksum.of_file(arguments.exe) if arguments.exe is not None else Checksum(arguments.sha256)
    return ReleaseAsset(arguments.version, download_url(arguments), checksum)


def main(argv: list[str]) -> int:
    """Command line: render the manifests and print their paths, or return 1 with the reason."""
    parser = argparse.ArgumentParser(description="Render the winget manifests of a VivArcDi release.")
    parser.add_argument("--version", required=True, help="the released version, as in package.json")
    parser.add_argument("--sha256", default=None, help="the SHA-256 of the setup EXE")
    parser.add_argument("--url", default=None, help="the download URL of the setup EXE")
    parser.add_argument("--exe", type=Path, default=None, help="the setup EXE, hashed here")
    parser.add_argument("--url-prefix", default=None, help="the release URL, the asset name is appended")
    parser.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "build" / "windows" / "winget",
        help="folder for the three manifests",
    )
    arguments = parser.parse_args(argv)
    try:
        paths = ManifestRenderer(release_asset(arguments)).write(arguments.out)
    except ManifestError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    for path in paths:
        print(path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
