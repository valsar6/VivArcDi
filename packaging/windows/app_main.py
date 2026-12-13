from __future__ import annotations

import sys
from pathlib import Path

from vivarcdi.cli import main

EXIT_CODE_OPTION = "--setup-exit-code"


class SetupExitCode:
    """Keeps the engine exit code in the file the setup reads for its own exit code."""

    def __init__(self, argv: list[str]):
        self._path, self._arguments = self._split(argv)

    def arguments(self) -> list[str]:
        """The arguments for `vivarcdi.cli.main`, without the setup option."""
        return self._arguments

    def store(self, code: int) -> None:
        """Write `code` to the setup file, or do nothing when no option was given."""
        if self._path is not None:
            self._path.write_text(str(code), encoding="ascii")

    @staticmethod
    def _split(argv: list[str]) -> tuple[Path | None, list[str]]:
        arguments = list(argv)
        if EXIT_CODE_OPTION not in arguments:
            return None, arguments
        index = arguments.index(EXIT_CODE_OPTION)
        if index + 1 >= len(arguments):
            return None, arguments
        path = Path(arguments[index + 1])
        del arguments[index : index + 2]
        return path, arguments


if __name__ == "__main__":
    request = SetupExitCode(sys.argv[1:])
    code = main(request.arguments())
    request.store(code)
    sys.exit(code)
