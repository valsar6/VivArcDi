class VivArcDiError(Exception):
    """Base class for errors the installer reports to the user."""


class UnsupportedPlatformError(VivArcDiError):
    """The operating system is neither macOS nor a Debian-based Linux."""


class PatchError(VivArcDiError):
    """window.html does not have the structure the patcher expects."""


class PermissionDeniedError(VivArcDiError):
    """The installer cannot write where it needs to."""


class InstallerError(VivArcDiError):
    """The installer cannot continue because something it needs is missing."""


class HookRegistrationError(VivArcDiError):
    """launchd did not load the update agent, so it will not reapply VivArcDi after a Vivaldi update."""


class WindowUnavailableError(VivArcDiError):
    """The window cannot open, for example because Tkinter is not installed."""
